import type { GraphQLResponse } from "../types/GraphQL";
import type { Dispatch } from "../types/Octopus";

// Octopus's GraphQL APIs (Kraken). Kept free of React: the server uses it.
// Inputs always go in variables, never into the query text, so a crafted value
// can't change the query.

const OCTOPUS_ENDPOINT = "https://api.octopus.energy/v1/graphql/";

// Octopus's error codes look like KT-CT-1124. Anything else isn't shown.
const ERROR_CODE = /^[A-Z]{2}-[A-Z]{2}-\d{4}$/;

// Octopus answered and refused the request. Its message is always ours, safe to
// show and log; Octopus's own text is never passed on, only its error code.
// Anything else (a timeout, a network error, an HTML error page) is a plain
// Error.
class OctopusError extends Error {}

const octopusRequest = async <T>(
  query: string,
  variables: Record<string, unknown>,
  {
    token,
    endpoint = OCTOPUS_ENDPOINT,
  }: { token?: string; endpoint?: string } = {},
): Promise<T> => {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: token } : {}),
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json()) as GraphQLResponse<T>;
  if (json.errors?.length) {
    const code = json.errors[0].extensions?.errorCode;
    throw new OctopusError(
      code && ERROR_CODE.test(code)
        ? `Octopus refused the request (error ${code})`
        : "Octopus refused the request",
    );
  }
  if (!json.data) throw new OctopusError("No data returned from Octopus");
  return json.data;
};

// Swaps an API key for a short-lived token. Throws if Octopus rejects the key.
const obtainToken = async (apiKey: string) => {
  const data = await octopusRequest<{
    obtainKrakenToken: { token: string } | null;
  }>(
    `mutation ObtainToken($apiKey: String!) {
      obtainKrakenToken(input: { APIKey: $apiKey }) { token }
    }`,
    { apiKey },
  );
  const token = data.obtainKrakenToken?.token;
  if (!token) throw new OctopusError("No token returned from Octopus");
  return token;
};

// Throws unless the token's owner can see this account.
const checkAccount = async (token: string, account: string) => {
  const data = await octopusRequest<{ account: { number: string } | null }>(
    `query Account($account: String!) {
      account(accountNumber: $account) { number }
    }`,
    { account },
    { token },
  );
  if (data.account?.number !== account)
    throw new OctopusError("Account not found");
};

// Intelligent Octopus's planned charging slots for the account.
const fetchPlannedDispatches = async (token: string, account: string) => {
  const data = await octopusRequest<{ plannedDispatches: Dispatch[] | null }>(
    `query PlannedDispatches($account: String!) {
      plannedDispatches(accountNumber: $account) { startDt endDt }
    }`,
    { account },
    { token },
  );
  return data.plannedDispatches ?? [];
};

// Whether the account has a device Intelligent Octopus controls (a car or
// charger). Without one there are no dispatch slots to show. If Octopus won't
// say, assume there is one, so the slots card shows as before.
const hasSmartDevice = async (token: string, account: string) => {
  try {
    const data = await octopusRequest<{ devices: { id: string }[] | null }>(
      `query Devices($account: String!) {
        devices(accountNumber: $account) { id }
      }`,
      { account },
      { token },
    );
    return data.devices === null || data.devices.length > 0;
  } catch {
    return true;
  }
};

// The name of the account's electricity import tariff, e.g. "Intelligent
// Octopus Go", for the dashboard. Export tariffs (Outgoing Octopus) are skipped.
// null if Octopus won't say: the dashboard then shows a general label.
const fetchTariffName = async (token: string, account: string) => {
  try {
    const data = await octopusRequest<{
      account: {
        electricityAgreements: { tariff: { displayName?: string } | null }[];
      } | null;
    }>(
      `query Tariff($account: String!) {
        account(accountNumber: $account) {
          electricityAgreements(active: true) {
            tariff {
              ... on StandardTariff { displayName }
              ... on DayNightTariff { displayName }
              ... on ThreeRateTariff { displayName }
              ... on HalfHourlyTariff { displayName }
              ... on PrepayTariff { displayName }
            }
          }
        }
      }`,
      { account },
      { token },
    );
    const names = (data.account?.electricityAgreements ?? []).map(
      (a) => a.tariff?.displayName ?? "",
    );
    return names.find((n) => n && !/outgoing|export/i.test(n)) ?? null;
  } catch {
    return null;
  }
};

export {
  OctopusError,
  octopusRequest,
  obtainToken,
  checkAccount,
  fetchPlannedDispatches,
  hasSmartDevice,
  fetchTariffName,
};
