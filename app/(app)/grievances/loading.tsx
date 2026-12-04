/** Shown instantly while the grievance list loads: the same shape as the real list. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading grievances">
      <div className="mb-7">
        <div className="skel h-[34px] w-[220px]" />
        <div className="skel mt-3 h-[16px] w-[340px] max-w-full" />
      </div>
      <div className="mb-4 flex justify-between gap-3">
        <div className="skel h-[32px] w-[360px] max-w-full rounded-[9px]" />
        <div className="skel hidden h-[30px] w-[260px] rounded-[9px] sm:block" />
      </div>
      <div className="group">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="row gap-4 py-3.5">
            <div className="skel h-[26px] w-[26px] flex-none rounded-full" />
            <div className="min-w-0 flex-1">
              <div className="skel h-[15px]" style={{ width: `${62 - (i % 3) * 12}%` }} />
              <div className="skel mt-2 h-[12px] w-[44%]" />
            </div>
            <div className="skel hidden h-[13px] w-[110px] lg:block" />
            <div className="skel hidden h-[13px] w-[120px] lg:block" />
            <div className="skel h-[13px] w-[80px]" />
          </div>
        ))}
      </div>
    </div>
  );
}
