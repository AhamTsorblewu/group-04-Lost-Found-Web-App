import type { AppConfig } from "../types/api";
import { ApiError, request } from "./client.ts";

const isList = (value: unknown) => Array.isArray(value);
const isObject = (value: unknown): value is Record<string, any> =>
  typeof value === "object" && value !== null;

/**
 * True when every section the screens read is present. A backend from a different version of the
 * app can answer with a config that lacks one; without this check the first screen to read it
 * would crash to a blank page instead of saying what is wrong.
 */
export const isCompleteConfig = (config: any): config is AppConfig =>
  isObject(config) &&
  [config.categories, config.itemTypes, config.itemStatuses, config.claimStatuses, config.campusLocations].every(
    isList,
  ) &&
  isList(config.claimRules?.open) &&
  isList(config.claimRules?.disputable) &&
  isObject(config.limits) &&
  isObject(config.uploads) &&
  isList(config.uploads.photo?.types) &&
  isList(config.uploads.proof?.types) &&
  typeof config.uploads.maxFileBytes === "number" &&
  typeof config.pagination?.adminMax === "number" &&
  isObject(config.account);

/** The application's rules (lists, limits, registration options), served by the backend */
export const getConfig = async () => {
  const config = await request<unknown>("/config");
  if (!isCompleteConfig(config)) {
    throw new ApiError(
      502,
      "The server's settings are incomplete. It may be running a different version of the app.",
    );
  }
  return config;
};
