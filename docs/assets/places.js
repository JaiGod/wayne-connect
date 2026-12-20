/* Wayne Connect — real photos of listed places, from Wikimedia Commons.
   Only photos whose Commons page names the place and gives a free license are listed.
   The image itself is a local copy at assets/places/<id>.webp; if that file is missing,
   the page simply shows no photo. Keys are resource ids from data.js. */
const PLACE_PHOTOS = {
  "nj-transit": {
    page: "https://commons.wikimedia.org/wiki/File:Wayne-Route_23_station_platform.jpg",
    author: "Adam E. Moreira", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    alt: "The train platform at the Wayne Route 23 Transit Center, looking in the inbound direction.",
    caption: "Wayne Route 23 Transit Center, train platform"
  }
};
