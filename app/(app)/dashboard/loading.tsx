/** Shown instantly while the dashboard figures are worked out. */
export default function Loading() {
  return (
    <div className="space-y-9" aria-busy="true" aria-label="Loading dashboard">
      <div>
        <div className="skel h-[34px] w-[200px]" />
        <div className="skel mt-3 h-[16px] w-[380px] max-w-full" />
      </div>
      <div className="group grid grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="px-5 py-4">
            <div className="skel h-[13px] w-[90px]" />
            <div className="skel mt-3 h-[34px] w-[60px]" />
            <div className="skel mt-3 h-[12px] w-[130px]" />
          </div>
        ))}
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="group space-y-3 p-4">
          {[70, 45, 55, 30, 40, 20, 35].map((w, i) => <div key={i} className="skel h-[18px]" style={{ width: `${w}%` }} />)}
        </div>
        <div className="group flex h-[260px] items-end justify-around p-6">
          {[60, 90, 40, 70].map((h, i) => <div key={i} className="skel w-[24px]" style={{ height: h }} />)}
        </div>
      </div>
    </div>
  );
}
