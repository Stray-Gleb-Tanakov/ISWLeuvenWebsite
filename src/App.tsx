import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router";
import Index from "./pages/Index";
import SiteSecrets from "./components/SiteSecrets";

// She peeks in 4-15 s after landing at the earliest, so her drawing code can load after the page is up
const IswChanPeek = lazy(() => import("./components/IswChanPeek"));

// Only the home page ships in the first download. Every other page (the game and ISW-Chan's pages are
// most of the site's code) is its own file, fetched the first time someone opens it.
const Events = lazy(() => import("./pages/Events"));
const Adult = lazy(() => import("./pages/Adult"));
const About = lazy(() => import("./pages/About"));
const Contact = lazy(() => import("./pages/Contact"));
const Resources = lazy(() => import("./pages/Resources"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Lokaal = lazy(() => import("./pages/Lokaal"));
const NothingWasHere = lazy(() => import("./components/NothingWasHere"));
const Catgirls = lazy(() => import("./pages/Catgirls"));
const Game = lazy(() => import("./pages/Game"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Members = lazy(() => import("./pages/Members"));
const Board = lazy(() => import("./pages/Board"));
const MemberSignup = lazy(() => import("./pages/MemberSignup"));
const IswChan = lazy(() => import("./pages/IswChan"));

const App = () => (
  <BrowserRouter>
    <SiteSecrets />
    <Suspense fallback={null}>
      <IswChanPeek />
    </Suspense>
    {/* Nothing while a page's file loads: it comes from the same server in a few ms, and a loading text would only flash */}
    <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/events" element={<Events />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/resources" element={<Resources />} />
        <Route path="/lokaal" element={<Lokaal />} />
        <Route path="/food" element={<NothingWasHere />} />
        <Route path="*" element={<NotFound />} />
        <Route path="/sponsor" element={<NotFound />} />
        <Route path="/adult" element={<Adult />} />
        <Route path="/catgirls" element={<Catgirls />} />
        <Route path="/mainframe_breach" element={<Game />} />
        <Route path="/privacypolicy" element={<PrivacyPolicy />} />
        <Route path="/members" element={<Members />} />
        <Route path="/member-signup" element={<MemberSignup />} />
        <Route path="/board" element={<Board />} />
        <Route path="/isw-chan" element={<IswChan />} />
      </Routes>
    </Suspense>
  </BrowserRouter>
);

export default App;
