// A small round preview of a color, with its code next to it (hide the code with showCode={false}).
const ColorSwatch = ({ hex, size = 20, showCode = true }) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: size, height: size, borderRadius: '50%', background: hex, border: '1px solid rgba(0,0,0,.2)', flexShrink: 0 }} />
        {showCode && <code>{hex}</code>}
    </span>
);

export default ColorSwatch;
