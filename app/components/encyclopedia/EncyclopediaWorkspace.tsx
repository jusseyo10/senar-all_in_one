"use client";

// 영웅 백과사전 목업을 포털 안에 iframe으로 띄워 보여준다.
// 데이터는 목업을 만들 당시의 DB 스냅샷이며, 실시간 DB 연동은 실제 구현 때 붙는다.
export default function EncyclopediaWorkspace() {
  return (
    <div className="-mx-7 -mt-6 -mb-12">
      <iframe
        src="/encyclopedia/index.html"
        title="영웅 백과사전"
        className="block w-full border-0 bg-[#f6f8fb]"
        style={{ height: "100vh" }}
      />
    </div>
  );
}
