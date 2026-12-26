import { Page } from "@/components/frame";
import { about } from "../about";

export const metadata = about("/privacy", "Privacy", "What Orphan Wave does with the times you paste in, and what the company that hosts it can see.");

export default function Privacy() {
  return (
    <Page title="Privacy" art={1902} open={<p>The gauge times you paste stay in your browser. There is no account, and I never ask for your name, email or location.</p>}>
      <section><div className="grid top-up"><div className="left"><h2>Your gauge times</h2></div><div className="right plain">
        <p>Your browser does the work on your own device. The list you paste, the CSV file you open and the day you pick are not sent to me or to anyone else.</p>
        <p>The page keeps no copy. Your browser may bring the box back when you reopen a closed tab, and that too is on your device.</p>
        <p>If you save the report, it is a file on your device, and your list is in it. Who gets that file is up to you.</p>
      </div></div></section>
      <section><div className="grid top-up"><div className="left"><h2>What the host sees</h2></div><div className="right plain">
        <p>Vercel hosts this site. Like any host, it gets your IP address, your browser’s name, the page you came from, the time, and the address of each page and file you open. It may show me some of that. The app itself keeps no log.</p>
        <p>Those addresses can say something about what you did here:</p>
        <ul>
          <li><b>Which wave you opened.</b> Its number can be in the web address, and its gauges and the sea-floor pictures around it have their own files.</li>
          <li><b>Which part of the sea you picked.</b> When you hide a wave on the globe, most browsers fetch close-up pictures of the sea floor around your spot, then around the middle between it and what the app found. If yours can’t use a graphics chip, or draws too slowly, the page uses a plainer globe instead, sometimes only after a while. The plainer globe fetches none. The exact spot is not sent. But from the pictures asked for, someone could work out which part of the sea it was in, and sometimes almost the exact spot, above all near land.</li>
          <li><b>That you played Beat the app.</b> The files asked for can show which wave you got, and hint at when you made your guess. Where you put your pin is not sent.</li>
          <li><b>That you moved a gauge’s clock.</b> The first time, the page fetches the small program that does it. Which clock you moved, and how far, is not sent.</li>
          <li><b>That you ran a list.</b> The page then fetches the sea map, settings and globe picture it needs. Those files are the same for everybody and for the examples too, and nothing from your list is in the request. But from which files are asked for and when, someone could guess whether your list worked and roughly how long it was.</li>
        </ul>
        <p>How long Vercel keeps this is up to Vercel: see <a href="https://vercel.com/legal/privacy-notice">its privacy notice</a>.</p>
      </div></div></section>
      <section><div className="grid top-up"><div className="left"><h2>Cookies and tracking</h2></div><div className="right plain">
        <p>The app sets no cookies. If you turn the sound on or off, your browser saves that choice on your device, and it is not sent anywhere. You can remove it by clearing this site’s data. Some browsers forget it sooner by themselves, and so does a private window. The app saves nothing else in your browser’s storage.</p>
        <p>Your browser may keep copies of the site’s files and the addresses you visited, as it does for any site.</p>
        <p>There are no ads and no visitor tracking. Nothing goes to an AI model. The maps, pictures and fonts all come from this site, and the sounds are made on your device.</p>
        <p>If you tap a link to another site, that site can see you came from Orphan Wave, but not which wave you were looking at. After that, its own rules apply.</p>
      </div></div></section>
      <section><div className="grid top-up"><div className="left"><h2>On your own computer</h2></div><div className="right plain">
        <p>The code also has a command-line tool you can run yourself. It reads the list you give it and saves a map on your computer. The tool itself sends nothing over the internet. It is installed and started with npm, which goes online for packages and its own updates. Your list is not part of that.</p>
      </div></div></section>
      <section><div className="grid top-up"><div className="left"><h2>Kids, removal and questions</h2></div><div className="right plain">
        <p>Nobody has to say who they are or how old they are, and there is nowhere to sign up.</p>
        <p>I hold nothing of yours to delete. To clear your side, clear this site’s data and history in your browser, and delete any report you saved.</p>
        <p>Questions? Ask on <a href="https://github.com/Vedu-2011/orphan-wave-app/issues">the project’s GitHub page</a>. Posts there are public, so please leave out anything private.</p>
        <p>Last updated December 25, 2026. If the app changes what it does with your data, I will change this page too.</p>
      </div></div></section>
    </Page>
  );
}
