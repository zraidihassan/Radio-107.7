#!/usr/bin/env python3
"""Génère l'identité visuelle de l'application : icône iOS, icônes PWA et
écrans de démarrage.

Ces images étaient jusqu'ici celles livrées par défaut par Angular et
Capacitor — le logo du framework. Une application installée sur un téléphone
montre son icône sur l'écran d'accueil : la laisser au logo d'un tiers serait
visible par l'utilisateur.

Le dessin est refait ici plutôt que versionné sous forme de fichiers binaires
difficiles à relire : la commande `npm run icones` régénère l'ensemble.

Usage : python3 scripts/generer-icones.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

RACINE = Path(__file__).resolve().parent.parent
BLEU = (46, 84, 150)
BLEU_FONCE = (28, 52, 96)
BLANC = (255, 255, 255)
GRAS = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
NORMAL = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def police(taille, gras=True):
    return ImageFont.truetype(GRAS if gras else NORMAL, taille)


def fond(cote):
    """Dégradé diagonal du bleu clair au bleu foncé."""
    img = Image.new("RGB", (cote, cote), BLEU)
    dessin = ImageDraw.Draw(img)
    for y in range(cote):
        for_x = y / max(cote - 1, 1)
        melange = tuple(
            round(BLEU[i] + (BLEU_FONCE[i] - BLEU[i]) * for_x) for i in range(3)
        )
        dessin.line([(0, y), (cote, y)], fill=melange)
    return img


def ondes(dessin, cx, cy, echelle):
    """Trois arcs de part et d'autre d'un point : le signal radio."""
    epaisseur = max(2, round(echelle * 0.055))
    for i, rayon in enumerate((0.16, 0.28, 0.40)):
        r = echelle * rayon
        boite = [cx - r, cy - r, cx + r, cy + r]
        # Arc gauche et arc droit : l'onde part du point central vers l'extérieur.
        dessin.arc(boite, start=125, end=235, fill=BLANC, width=epaisseur)
        dessin.arc(boite, start=-55, end=55, fill=BLANC, width=epaisseur)


def icone(cote, marge_relative=0.0):
    """Icône carrée. marge_relative réserve la zone sûre des icônes maskable."""
    img = fond(cote)
    dessin = ImageDraw.Draw(img)
    marge = cote * marge_relative
    utile = cote - 2 * marge
    cx, cy = cote / 2, marge + utile * 0.36

    # Point émetteur.
    r = utile * 0.075
    dessin.ellipse([cx - r, cy - r, cx + r, cy + r], fill=BLANC)
    ondes(dessin, cx, cy, utile)

    # « 107.7 » : lisible même réduit, c'est ce qui distingue l'icône.
    texte = "107.7"
    taille = utile * 0.30
    f = police(round(taille))
    while f.getbbox(texte)[2] - f.getbbox(texte)[0] > utile * 0.72 and taille > 8:
        taille -= 2
        f = police(round(taille))
    boite = f.getbbox(texte)
    largeur, hauteur = boite[2] - boite[0], boite[3] - boite[1]
    dessin.text(
        (cx - largeur / 2 - boite[0], marge + utile * 0.70 - hauteur / 2 - boite[1]),
        texte, font=f, fill=BLANC,
    )
    return img


def ecran_demarrage(cote):
    """Fond uni avec l'icône au centre, pour l'écran de lancement iOS."""
    img = fond(cote)
    dessin = ImageDraw.Draw(img)
    c = icone(round(cote * 0.30))
    img.paste(c, (round((cote - c.width) / 2), round((cote - c.height) / 2)))
    return img


def main():
    # Icône iOS : 1024×1024, sans transparence ni coins arrondis (Apple les pose).
    appicon = RACINE / "ios/App/App/Assets.xcassets/AppIcon.appiconset"
    if appicon.is_dir():
        icone(1024).save(appicon / "AppIcon-512@2x.png")

    # Écrans de démarrage iOS.
    splash = RACINE / "ios/App/App/Assets.xcassets/Splash.imageset"
    if splash.is_dir():
        for nom in ("splash-2732x2732.png", "splash-2732x2732-1.png",
                    "splash-2732x2732-2.png"):
            ecran_demarrage(2732).save(splash / nom)

    # Icônes du manifeste (application installable depuis le navigateur).
    public = RACINE / "public/icons"
    public.mkdir(parents=True, exist_ok=True)
    for taille in (72, 96, 128, 144, 152, 192, 384, 512):
        # « any » : coins vifs, le système arrondit. La même image sert de
        # « maskable » : le dessin tient dans la zone sûre, donc rien d'important
        # n'est rogné si le système applique un masque.
        icone(taille, marge_relative=0.10).save(public / f"icon-{taille}x{taille}.png")

    print("icônes et écrans de démarrage régénérés")


if __name__ == "__main__":
    main()
