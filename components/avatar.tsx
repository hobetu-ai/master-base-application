/** The four agent silhouettes from the mockup. `avatar` is 0..3. */
const COLORS = ["#583ded", "#146dba", "#b65823", "#087d70"];
const BACKGROUNDS = ["#ebe6ff", "#d9efff", "#ffead6", "#d5f5ed"];

function Shape({ i }: { i: number }) {
  if (i === 0)
    return (
      <>
        <circle cx="20" cy="21" r="13" />
        <circle cx="31" cy="9" r="4" />
      </>
    );
  if (i === 1)
    return (
      <>
        <rect x="7" y="10" width="26" height="23" rx="8" />
        <path d="M17 7h6v5h-6z" />
      </>
    );
  if (i === 2) return <path d="M7 25L14 9Q20 1 26 9L34 25Q36 33 27 33H13Q4 33 7 25" />;
  return (
    <>
      <rect x="7" y="8" width="26" height="25" rx="12" />
      <circle cx="10" cy="12" r="4" />
      <circle cx="30" cy="12" r="4" />
    </>
  );
}

export function AgentAvatar({ avatar, size = 35 }: { avatar: number; size?: number }) {
  const i = ((avatar % 4) + 4) % 4;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect width="40" height="40" rx="14" fill={BACKGROUNDS[i]} />
      <g fill={COLORS[i]}>
        <Shape i={i} />
      </g>
      <g fill="white">
        <rect x="14" y="17" width="3.6" height="7" rx="2" />
        <rect x="23" y="17" width="3.6" height="7" rx="2" />
      </g>
    </svg>
  );
}
