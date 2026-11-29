// The envelope every GraphQL endpoint replies with.
type GraphQLResponse<T> = {
  data?: T | null;
  // extensions.errorCode: Octopus's code for the error, e.g. KT-CT-1124.
  errors?: { message: string; extensions?: { errorCode?: string } }[];
};

export type { GraphQLResponse };
