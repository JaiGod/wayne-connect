/* Wayne Connect — photographs for the "Community in pictures" gallery on the home page.
   All six are free stock photographs from Unsplash (Unsplash License, https://unsplash.com/license).
   They illustrate kinds of community activity; they do not show Wayne residents or Wayne locations.
   file: 900 x 675 WebP in assets/photos/ · page: the photograph's own Unsplash page (credit link)
   cat: the directory category the picture links to · caption: a plain description of what is in the picture */
const PHOTOS = [
  { file: "assets/photos/food.webp", alt: "Volunteers sorting canned food donations.", credit: "Photo by Joel Muniz on Unsplash",
    page: "https://unsplash.com/photos/volunteers-sorting-canned-food-donations-3k3l2brxmwQ", cat: "food", caption: "Volunteers sort donated food" },
  { file: "assets/photos/planting.webp", alt: "Two people planting a small sapling in soil outdoors.", credit: "Photo by Kim Ampie on Unsplash",
    page: "https://unsplash.com/photos/people-planting-sapling-in-soil-BLnlzRWHxgM", cat: "volunteer", caption: "Planting a young tree" },
  { file: "assets/photos/cleanup.webp", alt: "Volunteers in t-shirts and protective gloves cleaning up litter in a wooded area.", credit: "Photo by Vitaly Gariev on Unsplash",
    page: "https://unsplash.com/photos/volunteers-cleaning-up-litter-in-a-forest-setting-SL4NGT-XP1I", cat: "recreation", caption: "Picking up litter in the woods" },
  { file: "assets/photos/tutoring.webp", alt: "Two women studying together at a table with a notebook and a tablet.", credit: "Photo by Vitaly Gariev on Unsplash",
    page: "https://unsplash.com/photos/two-women-studying-together-at-a-table-EYkx28n9Gi0", cat: "education", caption: "Studying together at a table" },
  { file: "assets/photos/seniors.webp", alt: "Older adults taking part in a group activity.", credit: "Photo by Age Cymru on Unsplash",
    page: "https://unsplash.com/photos/elderly-people-participating-in-a-group-activity-sFSPLp7QVrY", cat: "seniors", caption: "Older adults in a group activity" },
  { file: "assets/photos/market.webp", alt: "People shopping at an outdoor farmers market with fresh produce.", credit: "Photo by Jason Ng on Unsplash",
    page: "https://unsplash.com/photos/people-shopping-at-an-outdoor-farmers-market-with-fresh-produce-e3-9x-Ee238", cat: "food", caption: "Shopping at an outdoor farmers market" }
];
if (typeof module !== "undefined") module.exports = { PHOTOS };
