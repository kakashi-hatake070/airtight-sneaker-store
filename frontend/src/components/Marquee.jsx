/** Scrolling strip of brand lines under the hero. */
export default function Marquee({ items }) {
  const doubled = [...items, ...items]      // duplicated so the loop is seamless
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        {doubled.map((text, index) => (
          <span key={`${text}-${index}`}>{text} &nbsp;&#9679;</span>
        ))}
      </div>
    </div>
  )
}
