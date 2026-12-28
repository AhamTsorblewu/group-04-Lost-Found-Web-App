import { Logo } from "./Logo";
import { go } from "../lib/router";

export function Footer() {
  return (
    <footer>
      <div className="footer-grid">
        <div>
          <Logo />
          <p>Find what you lost. Return what you found.</p>
          <small>Built for the University of Ghana community.</small>
        </div>
        <div>
          <b>Explore</b>
          <button onClick={() => go("browse")}>Browse Items</button>
          <button onClick={() => go("browse", { type: "Lost Items" })}>Lost Items</button>
          <button onClick={() => go("browse", { type: "Found Items" })}>Found Items</button>
        </div>
        <div>
          <b>Contribute</b>
          <button onClick={() => go("post")}>Post a Found Item</button>
          <button onClick={() => go("claims")}>My Claims</button>
          <button onClick={() => go("posted")}>My Posted Items</button>
        </div>
        <div>
          <b>Support</b>
          <button>About</button>
          <button>Help Centre</button>
          <button>Privacy</button>
        </div>
      </div>
      <div className="footer-bottom">
        © {new Date().getFullYear()} FindIt UG <span>Privacy-conscious campus recovery</span>
      </div>
    </footer>
  );
}
