/** Shown instantly while a grievance loads: header, details and the deadline ring. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading grievance">
      <div className="mb-7">
        <div className="skel h-[16px] w-[100px]" />
        <div className="skel mt-3 h-[34px] w-[480px] max-w-full" />
        <div className="skel mt-3 h-[16px] w-[400px] max-w-full" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-8">
          <div className="group space-y-3 p-4">
            <div className="skel h-[14px] w-[95%]" />
            <div className="skel h-[14px] w-[88%]" />
            <div className="skel h-[14px] w-[60%]" />
          </div>
          <div className="group">
            {[0, 1, 2].map((i) => (
              <div key={i} className="row gap-3 py-4">
                <div className="skel h-[34px] w-[34px] flex-none rounded-full" />
                <div className="flex-1">
                  <div className="skel h-[13px] w-[30%]" />
                  <div className="skel mt-2 h-[14px] w-[80%]" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="group flex flex-col items-center gap-4 p-6">
          <div className="skel h-[148px] w-[148px] rounded-full" />
          <div className="skel h-[15px] w-[120px]" />
          <div className="skel h-[13px] w-[160px]" />
        </div>
      </div>
    </div>
  );
}
