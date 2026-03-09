const SF_STYLE = {
  fontFamily: '"SF Pro", "SF Pro Display", system-ui, -apple-system',
  fontWeight: 510,
  fontFeatureSettings: "'ss16'",
  fontVariationSettings: "'wdth' 100",
  lineHeight: 1,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
};

export function SFSymbol({ name, size = 16, color, style }) {
  return (
    <span
      role="img"
      aria-hidden="true"
      style={{
        ...SF_STYLE,
        fontSize: size,
        width: size * 1.5,
        height: size * 1.5,
        color,
        flexShrink: 0,
        ...style,
      }}
    >
      {name}
    </span>
  );
}
