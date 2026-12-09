/* Deployment settings. Leave a value empty and the page says plainly that the service is not connected.
   pagesBase: where atlas.html, gallery.html, cge.html, princeton.html and directory.html live ('' when mirrored beside this file).
   api:       base URL of the HTTP API created by infra/template.yaml (Stripe checkout and newsletter).
   stripe:    optional Stripe Payment Links, used when api is empty. */
window.MKI_CONFIG = {
  pagesBase: 'https://mathematical-knowledge-index.adilsoncandundo.chatgpt.site/',
  api: '',
  /* Sign-up page for Letters from the Index, hosted by BillionMail (double opt-in). */
  newsletter: 'https://mathindex-mail.ample.run/subscribe_form.html?token=799babcdc037',
  /* Stripe Payment Links in Canadian dollars. once and monthly map an amount to its link, e.g. once: { 5: 'https://buy.stripe.com/…' }.
     donateUrl and monthlyUrl are fallbacks used for any amount without its own link. */
  stripe: { donateUrl: 'https://buy.stripe.com/9B66oz7jAdqhbTd7hb6Vq02', monthlyUrl: '', once: {}, monthly: {} },
  /* Simulator modules. Each is its own page that exports start(canvas, onState) from a script. Add the next model here. */
  simulators: [
    { title: 'Steel Works · Andrew Carnegie Foundry Simulator', href: 'steelworks.html' },
    { title: 'Steel Works Supply Desk · Problems of a Steel Supplier, and Their Solutions', href: 'steelworks.html#supply' },
    { title: 'Steelworks Crater Maker · the ending', href: 'crater/index.html' },
    { title: 'Rockefeller Offshore · Eight Rigs, Pipelines and a Refinery to Run', href: 'rigs.html' },
    { title: 'Deal Maker · Real Estate Development Game', href: 'dealmaker.html' },
    { title: 'Music Entrepreneur Simulator · Digital Conductor', href: 'music.html' },
    { title: 'Game Studio · A Game Designer’s Production Game', href: 'gamestudio.html' },
    { title: 'Watch Repair Shop · Horology', href: 'repair.html' },
    { title: 'Swiss Watch Manufacturing · The Wisemen Atelier', href: 'watchmaking/index.html' },
    { title: 'StareDecisisArts · Film and Game Studio Simulator', href: 'staredecisisarts/index.html' }, /* sda:sim */
    { title: 'Adaptive Geometric Particularization · Cars, Aircraft, a Motorcycle, a House and a Carbine, in Blue', href: 'agp.html' }
  ]
};
