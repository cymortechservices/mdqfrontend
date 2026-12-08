//Hello stalker!
const openMenuButton = document.getElementById("open-menu");
const closeMenuButton = document.getElementById("close-menu");
const navMenu = document.querySelector(".nav-menu");

if (openMenuButton && closeMenuButton && navMenu) {
  openMenuButton.addEventListener("click", () => {
    navMenu.classList.toggle("visible");
  });
  closeMenuButton.addEventListener("click", () => {
    navMenu.classList.remove("visible");
  });
}

function injectSiteFooter() {
  if (document.querySelector(".site-footer")) {
    return;
  }

  const email = atob("aW5mb0BrYXJpbWlxdWUuY29t");
  const footer = document.createElement("footer");
  footer.className = "site-footer";
  footer.innerHTML = `
    <div class="site-footer__inner">
      <div class="site-footer__brand-block">
        <div class="site-footer__brand">
          <img src="../images/karimique_logo.webp" alt="Karimique logo" />
          <div>
            <strong>MDQ</strong>
            <span>Medical exam practice for student doctors</span>
          </div>
        </div>

        <div class="site-footer__contact" aria-label="Karimique contact information">
          <a
            class="footer-whatsapp"
            href="https://wa.me/254700457508?text=Hello%20Karimique%2C%20I%20would%20like%20to%20know%20more%20about%20your%20medical%20exam%20practice."
            target="_blank"
            rel="noreferrer"
          >
            0700457508
          </a>
          <a
            class="footer-email"
            href="mailto:${email}"
            data-footer-email
            aria-label="General enquiries"
          >
            ${email}
          </a>
        </div>
      </div>

      <div class="site-footer__links">
        <div class="site-footer__group">
          <h3>Navigation</h3>
          <ul>
            <li><a href="/">Home</a></li>
            <li><a href="/pages/learn.html">Learn</a></li>
            <li><a href="/pages/login.html">Login</a></li>
            <li><a href="/pages/signup.html">Sign up</a></li>
          </ul>
        </div>
        <div class="site-footer__group">
          <h3>Legal</h3>
          <ul>
            <li><a href="/terms">Terms of Service</a></li>
            <li><a href="/privacy-policy">Privacy Policy</a></li>
          </ul>
        </div>
      </div>
    </div>
    <div class="site-footer__bottom">
      <p>© 2026 Karimique Labs. All rights reserved.</p>
    </div>
  `;

  const emailLink = footer.querySelector("[data-footer-email]");
  if (emailLink) {
    emailLink.href = `mailto:${email}`;
    emailLink.textContent = email;
  }

  document.body.appendChild(footer);
  const whatsappWidget = document.createElement("a");
  whatsappWidget.href =
    "https://wa.me/254700457508?text=Hello%20Karimique%2C%20I%20would%20like%20to%20know%20more%20about%20your%20medical%20exam%20practice.";
  whatsappWidget.className = "whatsapp-float";
  whatsappWidget.setAttribute("target", "_blank");
  whatsappWidget.setAttribute("rel", "noreferrer");
  whatsappWidget.setAttribute("aria-label", "Chat on WhatsApp");
  whatsappWidget.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232"/>
    </svg>
  `;
  document.body.appendChild(whatsappWidget);
}

injectSiteFooter();
