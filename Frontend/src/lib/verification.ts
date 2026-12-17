import { ApiError } from "../api/client";
import { go } from "./router";

/**
 * When the server only lets verified students post and claim, it answers with
 * VERIFICATION_REQUIRED. Takes the user to the verification screen and returns true.
 */
export function sendToVerification(error: unknown) {
  if (error instanceof ApiError && error.code === "VERIFICATION_REQUIRED") {
    go("verify", { required: "1" });
    return true;
  }
  return false;
}
