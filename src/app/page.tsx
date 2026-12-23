import { App } from "@/components/App";
import { ThreeWays } from "@/components/charts";
import { km } from "@/components/words";
import network from "../../public/data/network.json";
import score from "../../public/data/score.json";

export default function Page() {
  return (
    <App>
      <h2>How close it gets</h2>
      <p>I fixed the rule first, then scored it once on {score.events} waves it had never been scored on.</p>
      <ThreeWays />
      <p>My pin beat the first gauge in {score.closerThanFirst} of {score.events}, and the flat ocean in {score.closerThanFlat}. With only {score.events} waves, the lead over the first gauge could still be luck.</p>
      <p>That counts all {score.events}, even the {score.refused} where this app says “Can’t tell”. So {km(score.medianKm)} is not how close the pins you see here will be.</p>
      <p>“Can’t tell” is too shy, and it does not catch every bad pin. The {score.refused} it refused had a middle miss of {km(score.refusedMedianKm)}. The {score.answered} it answered had {km(score.answeredMedianKm)}. <a href="/misses">See where it fails</a>.</p>
      <h2>How it finds the start</h2>
      <p className="formula">speed = √(9.81 × depth)</p>
      <p>A tsunami is so long that only water depth sets its speed. From that I know how long the trip takes from any square of sea to each gauge.</p>
      <p>Then I try every square. Each gauge’s clock, minus its trip, says when the wave left. At the true start, all the gauges name the same moment. The pin goes where they disagree least. <a href="/how">Check one by hand</a>.</p>
      <h2>What to know before you trust it</h2>
      <p>The recorded source is usually an earthquake’s centre. A big quake can break along hundreds of kilometres, so the wave may not start exactly there. That is why I say “distance from the recorded source”.</p>
      <p>When you hide a wave, I add an error to every clock. Half the errors are under {network.typicalClockErrorMin} minutes, the usual gap I measured between real arrivals and my trip times. Your wave travels over the same map I search with, so it is easier than a real one.</p>
      <p className="sources">Arrival times: NCEI/WDS Global Historical Tsunami Database, NOAA, <a href="https://doi.org/10.7289/V5PN93H7">doi:10.7289/V5PN93H7</a>. Sea floor: ETOPO 2022, NOAA, <a href="https://doi.org/10.25921/fd45-gt74">doi:10.25921/fd45-gt74</a>.</p>
    </App>
  );
}
