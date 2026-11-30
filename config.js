// A Verse For You settings. Edit here only.
window.WALL_CONFIG = {
  // Stripe Payment Link. Empty = button shows "Opens soon".
  paymentLink: "",
  // Custom field keys on the Payment Link (must match Stripe).
  fields: { honoree: "honoree", verse: "verseref", note: "note" },
  // Where approved dedications live (written by the sync job on main).
  dataUrl: "https://raw.githubusercontent.com/SimpBros/a-verse-for-you/main/dedications.json",
  fallbackDataUrl: "dedications.json",
  siteUrl: "https://simpbros.github.io/a-verse-for-you/",
  contact: "",
  maxName: 30,
  maxNote: 80,
  maxQty: 25
};
