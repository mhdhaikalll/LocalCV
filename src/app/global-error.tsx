"use client";

/** The layout itself failed, so this brings its own page and leans on nothing. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          minHeight: "100vh",
          margin: 0,
          padding: "15vh 24px",
          background: "#f789ae",
          color: "#2a0f24",
          fontFamily: "system-ui, sans-serif",
          lineHeight: 1.6,
        }}
      >
        <title>Something went wrong · ResumeLah</title>
        <main style={{ maxWidth: 560, margin: "0 auto" }}>
          <h1 style={{ margin: 0, fontSize: 40, lineHeight: 1.1 }}>ResumeLah stopped working.</h1>
          <p style={{ fontSize: 18 }}>
            Your resume is saved in this browser and this has not touched it. Trying again is often
            enough.
          </p>
          <button
            type="button"
            onClick={retry}
            style={{
              minHeight: 52,
              padding: "0 24px",
              border: 0,
              borderRadius: 14,
              background: "#2a0f24",
              color: "#ffffff",
              font: "inherit",
              fontSize: 18,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
