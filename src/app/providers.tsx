"use client";

import { MantineProvider } from "@mantine/core";
import { theme } from "./theme";

/**
 * Mantine lives in a client boundary so the theme object is imported here, not
 * serialized across from the server layout. Serialization would drop the
 * non-enumerable markers on `virtualColor`, and the brand colour would stop
 * switching between teal (light) and amber (dark).
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MantineProvider theme={theme} defaultColorScheme="light">
      {children}
    </MantineProvider>
  );
}
