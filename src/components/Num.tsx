// Sets the numbers inside a string in the monospace face (Every-Number-Mono Rule)
// while the words around them stay in the text face: 'Mon, 30 Nov 2026'.
export function Num({ children }: { children: string }) {
  return (
    <>
      {children.split(/(\d[\d,.:]*)/).map((part, i) =>
        i % 2 ? (
          <span key={i} className="num">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  )
}
