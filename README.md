# Shanti Devi Memorial Hospital – HMS demo

Clickable demo of a hospital management system for Shanti Devi Memorial Hospital (Nawada, New Delhi).
One system for OPD, wards, ICU, pharmacy, laboratory and billing, plus a patient app, all working on the same data.

**This is a demo with sample data.** Hospital details and the doctors' names are taken from
[sdevimh.com](https://www.sdevimh.com/). Every patient, bill, report, rate and staff name other than the doctors is made up.
No login needs a password, payments are simulated, and every document preview carries a "SAMPLE" watermark.

## Logins

Open the page and choose a login: Super admin, Doctor, Nurse, Front desk, Pharmacy, Laboratory, Billing and insurance,
or the Patient app (English and Hindi). "Start the guided demo" walks through one patient from booking to discharge.

The browser's Back and Forward buttons work inside the demo. Reloading the page loads the original sample data again.

## Running it

It is a static site with no build step: plain HTML, CSS and JavaScript.

- Locally: open `index.html` in a browser.
- Render: Static Site, publish directory `.`, build command `echo "static site, no build step"`.

## Files

- `index.html` – page shell
- `css/app.css` – styles (light and dark)
- `js/01-core.js` … `js/09-boot.js` – helpers, sample data, shell, and one file per group of screens
- `assets/` – hospital logo

Prepared by Pytech Digital.
