const goods: Record<string, [string, string]> = {
  Grapes: ["#ad83e3", "M3 3h10v6h-2v3H9v3H6v-3H4V9H3z"],
  Cheese: ["#ffcd61", "M1 9l10-6 4 4v7H1z"],
  Juice: ["#ff9354", "M5 1h6v4l2 2v8H3V7l2-2z"],
  Fish: ["#75ccd8", "M1 4l4 3 4-3h4v2h2v5h-2v2H9l-4-3-4 3z"],
  Jam: ["#ef668a", "M3 2h10v3H3zM3 6h10v9H3z"],
  Milk: ["#9adaff", "M5 1h6v2h1v2h1v10H3V5h1V3h1z"],
  Bread: ["#edaf62", "M3 3h10v2h2v5h-2v4H3v-4H1V5h2z"],
  Apples: ["#ff737d", "M3 5h4v1h2V5h4v2h1v5h-2v3H4v-2H2V7h1z"],
  Rice: ["#fff1c4", "M3 7V5h2V3h6v2h2v2h2v3h-2v2h-2v2H5v-2H3v-2H1V7z"],
  Tea: ["#8edbb5", "M2 6h10v1h3v5h-4v2H4v-2H2zm10 2v2h2V8z"],
  Beans: ["#ff8684", "M2 6h4v6H4v2H1V9h1zm7-3h4v2h2v5h-4V8H9z"],
  Pasta: ["#ffcd65", "M1 4h3v2h2v1h4V5h2V4h3v9h-3v-1h-2v-2H6v1H4v2H1z"],
  Salt: ["#dae8ff", "M5 2h6v4h1v8H4V6h1z"],
  Eggs: ["#ffe1b1", "M6 2h4v2h2v3h1v5h-2v2H5v-2H3V7h1V4h2z"],
  Oil: ["#fbd94a", "M6 1h4v5h2v2h1v7H3V8h1V6h2z"],
  Limes: ["#9add66", "M5 3h6v2h2v2h1v5h-2v2H5v-1H3v-2H2V6h3z"],
  Carrots: ["#ff9847", "M5 6h8v3h-2v2H9v2H6v2H2v-3h1V9h2z"],
  Pears: ["#d1df6c", "M6 4h4v3h2v2h2v4h-2v2H4v-2H2V9h2V7h2z"],
  Oats: ["#efd593", "M3 2h10v12H3z"],
  Nuts: ["#d09a62", "M3 4h4v2h2v3h3v2h2v3H8v-2H6v-2H3z"],
};
export function Grocery({ item }: { item: string }) {
  const sprite = goods[item];
  if (!sprite) return null;
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
      <path fill={sprite[0]} d={sprite[1]} />
      <path fill="#fff" opacity=".65" d="M5 7h2v3H5z" />
      {/Apples|Pears|Carrots/.test(item) && (
        <path fill="#67d896" d="M8 6V3h2V1h4v2h-2v2h-2v1z" />
      )}
      {/Milk|Oats|Salt|Oil|Rice/.test(item) && (
        <path fill="#598fce" d="M3 10h10v3H3z" />
      )}
    </svg>
  );
}
export const groceries = Object.keys(goods);
