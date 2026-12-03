import { useState } from "react";
import useToast from "../../contexts/useToast";
import useAuth from "../auth/useAuth";
import PasswordForm from "./PasswordForm";

// Part of the Sign-in card. The password used to log in with email: change
// it, or, for Google users, add one. Adding a password keeps Google sign-in
// working.
const PasswordSection = () => {
  const { me } = useAuth();
  const { showToast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const hasPassword = me?.hasPassword ?? false;

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-strong">Password</h3>
      {isEditing ? (
        <PasswordForm
          onDone={(message) => {
            setIsEditing(false);
            showToast(message, "success");
          }}
          onCancel={() => {
            setIsEditing(false);
          }}
        />
      ) : (
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-gray-400">
            {hasPassword
              ? "Changing your password logs out your other devices."
              : "You log in with Google. You can also add a password, so you can log in with your email if you can't use Google. Google sign-in keeps working."}
          </p>
          <button
            onClick={() => {
              setIsEditing(true);
            }}
            className="px-3 py-1.5 rounded-xl text-sm font-medium bg-gray-700 hover:bg-gray-600 transition-colors shrink-0"
          >
            {hasPassword ? "Change password" : "Add a password"}
          </button>
        </div>
      )}
    </div>
  );
};

export default PasswordSection;
