import { Junction } from "@/components/junction";
import { MarksChart } from "@/components/landing/marks-chart";
import { TwoColumns } from "@/components/landing/two-columns";
import { Workspace } from "@/components/workspace";

export default function Home() {
  return (
    <main>
      <Workspace />
      <Junction />
      <MarksChart />
      <TwoColumns />
    </main>
  );
}
