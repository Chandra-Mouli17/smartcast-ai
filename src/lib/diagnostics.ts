export const diagnosticsEnabled = process.env.NODE_ENV === "development" &&
  process.env.NEXT_PUBLIC_SMARTCAST_DIAGNOSTICS === "true";
