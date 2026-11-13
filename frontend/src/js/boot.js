/* Chargé avant le premier affichage (script classique, quelques octets) : signale au CSS que JavaScript est
   disponible, pour que la visite filmée s'affiche directement dans sa version immersive, sans saut de mise en page. */
document.documentElement.classList.add('js');
