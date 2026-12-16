import pkg from "../../../package.json";

/** The app version, from package.json (raised by the release workflow). */
export const APP_VERSION: string = pkg.version;
