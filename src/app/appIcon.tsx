// The app icon, drawn once and rendered as PNG in every size (app/icon.tsx, app/apple-icon.tsx).

export function AppIconImage({ size }: { size: number }) {
  return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", background: "#3b755b" }}>
      {/* A speech bubble with two lines of text: a conversation being translated. */}
      <div style={{ position: "relative", display: "flex", flexDirection: "column", justifyContent: "center", gap: size * 0.06, width: size * 0.56, height: size * 0.42, padding: `0 ${size * 0.08}px`, borderRadius: size * 0.1, background: "#f8f8f3" }}>
        <div style={{ height: size * 0.06, width: "100%", borderRadius: size * 0.03, background: "#3b755b" }} />
        <div style={{ height: size * 0.06, width: "62%", borderRadius: size * 0.03, background: "#f4b35e" }} />
        <div style={{ position: "absolute", left: size * 0.1, bottom: -size * 0.045, width: size * 0.1, height: size * 0.1, background: "#f8f8f3", transform: "rotate(45deg)" }} />
      </div>
    </div>
  );
}
