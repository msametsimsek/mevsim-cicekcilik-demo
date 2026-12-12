# Atelier Pétale, fleuriste avec boutique en ligne — React + TypeScript + Tailwind CSS

Site complet et gratuit pour un fleuriste, avec de vraies photos : boutique filtrable, composeur de bouquet avec aperçu en direct, panier et livraison par zone.

Six pages prêtes à publier, illustrées de photos libres de droits (CC0) : accueil avec occasions, bouquets du moment, mariages et avis ; boutique de onze bouquets filtrable par occasion, couleur et budget, avec tri, choix de la taille et ajout au panier ; composeur tige par tige avec aperçu dessiné en direct, emballage, carte et prix ; panier avec quantités, retrait ou livraison, frais calculés selon le code postal, livraison le jour même avant 14 h et créneaux, puis demande de commande ; mariages et contact ; mentions légales. Données structurées Florist, thème sombre automatique, polices hébergées localement.

## Installation

Copiez le dossier `src/` dans un projet React 18+ (Vite, Next.js…) configuré avec Tailwind CSS 4, importez `src/styles.css` une fois, puis affichez `App` ou branchez chaque page de `src/pages/` sur votre routeur (React Router, routes Next.js). Les coordonnées, horaires et menus sont centralisés dans `src/site.ts`.

## Personnalisation

**Formulaire de contact.** Renseignez l'attribut `data-endpoint` du formulaire (ou `formEndpoint` dans `src/site.ts` pour React, ou dans le bloc HTML du formulaire du modèle de la page de contact pour WordPress) avec l'adresse de votre service d'envoi : votre propre API ou un service de formulaires compatible JSON. Les champs sont envoyés en `multipart/form-data` et un message de confirmation ou d'erreur est annoncé aux lecteurs d'écran. Tant que l'adresse est vide, le formulaire l'indique clairement au lieu de simuler un envoi.

**Cookies.** Le bandeau demande le consentement à la mesure d'audience, avec un refus aussi simple que l'acceptation, et le redemande après six mois. Chargez votre outil de statistiques uniquement à l'écoute de l'événement `consentchange` (`event.detail.analytics === true`). Si votre site ne dépose aucun cookie soumis à consentement, supprimez le bandeau et le lien « Gérer les cookies ».

**Mentions légales.** La page fournie est un modèle à compléter avec vos informations et à faire vérifier par un professionnel.

**Polices.** Les polices sont hébergées avec le site (aucun appel à un service tiers) et distribuées sous licence SIL Open Font License, jointe dans `fonts/`.

## Accessibilité

Contrastes conformes WCAG 2.1 AA, navigation complète au clavier, focus visibles et animations réduites lorsque `prefers-reduced-motion` est activé.

---

# Atelier Pétale, florist with online shop — React + TypeScript + Tailwind CSS

Complete free website for a florist with real photos: filterable shop, bouquet builder with live preview, cart and delivery by area.

Six pages ready to publish, illustrated with royalty-free (CC0) photos: home with occasions, featured bouquets, weddings and reviews; a shop of eleven bouquets filterable by occasion, colour and budget, with sorting, size choice and add to cart; a stem-by-stem builder with a live drawn preview, wrapping, card and price; a cart with quantities, pickup or delivery, fees by postcode, same-day delivery before 2 pm and time slots, then an order request; weddings and contact; legal notice. Florist structured data, automatic dark mode, self-hosted fonts.

## Installation

Copy the `src/` folder into a React 18+ project (Vite, Next.js…) set up with Tailwind CSS 4, import `src/styles.css` once, then render `App` or wire each page of `src/pages/` to your router (React Router, Next.js routes). Contact details, opening hours and menus live in `src/site.ts`.

## Customization

**Contact form.** Set the form's `data-endpoint` attribute (or `formEndpoint` in `src/site.ts` for React, or in the form's HTML block of the contact page template for WordPress) to your delivery service URL: your own API or a JSON-compatible form service. Fields are posted as `multipart/form-data` and a confirmation or error message is announced to screen readers. While the URL is empty, the form says so clearly instead of faking a submission.

**Cookies.** The banner asks for consent to audience measurement, with refusing as easy as accepting, and asks again after six months. Load your analytics tool only when the `consentchange` event fires with `event.detail.analytics === true`. If your site sets no consent-based cookie, remove the banner and the "Manage cookies" link.

**Legal notice.** The provided page is a template to complete with your details and have reviewed by a professional.

**Fonts.** Fonts are self-hosted (no third-party request) and distributed under the SIL Open Font License, included in `fonts/`.

## Accessibility

WCAG 2.1 AA contrast, full keyboard navigation, visible focus states and reduced motion when `prefers-reduced-motion` is set.
