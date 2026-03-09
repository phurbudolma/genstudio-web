/**
 * Extracts structured scene commands and AI-generated suggestions from response text.
 * Commands: ```scene-command blocks. Suggestions: ```scene-suggestions blocks.
 */
export function parseCommands(responseText) {
  const commands = [];
  const suggestions = [];
  let displayText = responseText;

  const commandPattern = /```scene-command\s*\n([\s\S]*?)```/g;
  let match;

  while ((match = commandPattern.exec(responseText)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (Array.isArray(parsed)) {
        commands.push(...parsed);
      } else {
        commands.push(parsed);
      }
    } catch {
      // skip malformed command blocks
    }
    displayText = displayText.replace(match[0], '').trim();
  }

  const suggestPattern = /```scene-suggestions\s*\n([\s\S]*?)```/g;
  while ((match = suggestPattern.exec(responseText)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (Array.isArray(parsed)) {
        suggestions.push(...parsed);
      } else {
        suggestions.push(parsed);
      }
    } catch {
      // skip malformed suggestion blocks
    }
    displayText = displayText.replace(match[0], '').trim();
  }

  return { displayText, commands, suggestions };
}

const OBJECT_COLORS = {
  red: '#e05a5a',
  blue: '#386fa4',
  green: '#4a9e7a',
  yellow: '#f0c35e',
  orange: '#fbb47b',
  purple: '#8b6bbf',
  pink: '#ebbbb1',
  white: '#e8e8ea',
  black: '#1a1a1e',
  brown: '#8b5e3c',
  gray: '#7a8a9e',
  grey: '#7a8a9e',
  gold: '#e8a83e',
  silver: '#b8d8d8',
  stone: '#8a9aaa',
  wood: '#a0714f',
  wooden: '#a0714f',
  teal: '#5aacac',
  coral: '#e88a72',
  navy: '#2a4a6b',
  sky: '#6cb4d8',
  peach: '#ebbbb1',
  mint: '#88ccaa',
  sand: '#d8c8a0',
  slate: '#5a7088',
  rust: '#c06040',
  ivory: '#f0ece0',
  copper: '#c07850',
  jade: '#4a9e7a',
};

const DEFAULT_PALETTE = [
  '#386fa4', '#5aacac', '#b8d8d8', '#ebbbb1', '#fbb47b',
  '#e88a72', '#6cb4d8', '#88ccaa', '#8b6bbf', '#f0c35e',
];

let paletteIndex = 0;

export function resolveColor(colorName) {
  if (!colorName) {
    const color = DEFAULT_PALETTE[paletteIndex % DEFAULT_PALETTE.length];
    paletteIndex++;
    return color;
  }
  if (colorName.startsWith('#')) return colorName;
  const lower = colorName.toLowerCase();
  return OBJECT_COLORS[lower] || colorName;
}
