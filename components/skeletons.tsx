/** Loading placeholders shown while a page streams its data. */

export const Skel = ({ h = 18, w = "100%", mb = 12 }: { h?: number; w?: number | string; mb?: number }) => (
  <div className="skel" style={{ height: h, width: w, marginBottom: mb }} />
);

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy>
      <Skel h={20} w={200} mb={14} />
      {Array.from({ length: rows }, (_, i) => (
        <Skel key={i} h={64} mb={8} />
      ))}
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div aria-busy style={{ marginTop: 23 }}>
      <div className="row between" style={{ marginBottom: 18 }}>
        <Skel h={28} w={220} mb={0} />
        <Skel h={34} w={140} mb={0} />
      </div>
      <Skel h={36} w={420} mb={16} />
      <Skel h={380} />
    </div>
  );
}

export function DocSkeleton() {
  return (
    <div aria-busy style={{ marginTop: 23 }}>
      <Skel h={28} w={260} mb={20} />
      <div className="two">
        <Skel h={520} />
        <div>
          <Skel h={120} />
          <Skel h={140} />
          <Skel h={120} />
        </div>
      </div>
    </div>
  );
}

export function ChatSkeleton() {
  return (
    <>
      <div className="head row" aria-busy>
        <Skel h={38} w={38} mb={0} />
        <Skel h={22} w={160} mb={0} />
      </div>
      <div className="scroll">
        <div className="thread">
          <Skel h={16} w={60} mb={30} />
          <Skel h={90} />
        </div>
      </div>
    </>
  );
}

export function PrefsSkeleton() {
  return (
    <div aria-busy>
      <Skel h={20} w={160} mb={12} />
      <Skel h={160} />
      <Skel h={20} w={160} mb={12} />
      <Skel h={120} />
    </div>
  );
}
