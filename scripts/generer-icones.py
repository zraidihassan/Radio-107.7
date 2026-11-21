#!/usr/bin/env python3
"""Génère l'identité visuelle de l'application : icônes iOS, icônes PWA,
icônes et écrans de démarrage Android.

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


def icone(cote, marge_relative=0.0, fond_transparent=False):
    """Icône carrée. marge_relative réserve la zone sûre des icônes maskable."""
    if fond_transparent:
        img = Image.new("RGBA", (cote, cote), (0, 0, 0, 0))
    else:
        img = fond(cote).convert("RGBA")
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


def logo_centre(cote, occupation=0.62):
    """Le dessin seul (point, ondes, « 107.7 »), centré et transparent.

    `icone()` place le dessin légèrement au-dessus du centre, ce qui convient à
    un carré mais pas aux masques d'Android : un premier plan adaptatif est
    rogné par un cercle dont le diamètre vaut 72/108 du canevas, et un dessin
    décalé vers le haut y perdrait ses ondes. On recadre donc sur la boîte du
    dessin, puis on le repose au centre, à l'échelle demandée.
    """
    dessin = icone(cote, fond_transparent=True)
    dessin = dessin.crop(dessin.getbbox())
    cible = cote * occupation
    echelle = cible / max(dessin.width, dessin.height)
    dessin = dessin.resize(
        (max(1, round(dessin.width * echelle)), max(1, round(dessin.height * echelle))),
        Image.LANCZOS,
    )
    canevas = Image.new("RGBA", (cote, cote), (0, 0, 0, 0))
    canevas.paste(dessin, ((cote - dessin.width) // 2, (cote - dessin.height) // 2), dessin)
    return canevas


def icone_ronde(cote):
    """Icône ronde : le masque circulaire est appliqué ici, pas par le système."""
    carre = fond(cote).convert("RGBA")
    logo = logo_centre(cote, occupation=0.60)
    carre.paste(logo, (0, 0), logo)
    masque = Image.new("L", (cote, cote), 0)
    ImageDraw.Draw(masque).ellipse([0, 0, cote - 1, cote - 1], fill=255)
    ronde = Image.new("RGBA", (cote, cote), (0, 0, 0, 0))
    ronde.paste(carre, (0, 0), masque)
    return ronde


def android_icones():
    """Icônes de l'écran d'accueil Android.

    Android 8 et suivants composent l'icône à partir d'un fond et d'un premier
    plan séparés, puis appliquent leur propre masque (rond, carré arrondi,
    goutte...). Le premier plan doit donc être transparent et dégagé sur les
    bords, sans quoi le masque rogne le dessin.
    """
    res = RACINE / "android/app/src/main/res"
    if not res.is_dir():
        return

    densites = {
        "mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192,
    }
    for densite, cote in densites.items():
        dossier = res / f"mipmap-{densite}"
        if not dossier.is_dir():
            continue
        # Icône complète : secours pour les appareils antérieurs à Android 8.
        icone(cote, marge_relative=0.10).save(dossier / "ic_launcher.png")
        icone_ronde(cote).save(dossier / "ic_launcher_round.png")
        # Premier plan adaptatif : 108/48 de la taille de l'icône. Android n'en
        # montre que le disque de 72/108 (zone sûre : 66/108) ; 0,48 est la plus
        # grande échelle qui y tienne, le dessin s'étalant en largeur avec les
        # ondes. Au-delà, le masque rogne les arcs.
        cote_fg = round(cote * 108 / 48)
        logo_centre(cote_fg, occupation=0.48).save(
            dossier / "ic_launcher_foreground.png")

    # Fond adaptatif : Android lit cette couleur sous le premier plan.
    valeurs = res / "values" / "ic_launcher_background.xml"
    if valeurs.is_dir():
        valeurs.write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            "<resources>\n"
            '    <color name="ic_launcher_background">#2E5496</color>\n'
            "</resources>\n"
        )

    # Écrans de démarrage : le fond, l'icône centrée.
    for dossier in res.glob("drawable*"):
        splash = dossier / "splash.png"
        if not splash.is_file():
            continue
        largeur, hauteur = Image.open(splash).size
        ecran = fond(max(largeur, hauteur)).crop((0, 0, largeur, hauteur))
        cote = round(min(largeur, hauteur) * 0.30)
        logo = icone(cote)
        ecran.paste(logo, ((largeur - cote) // 2, (hauteur - cote) // 2))
        ecran.save(splash)


def main():
    # Icône iOS : 1024×1024, sans transparence ni coins arrondis (Apple les pose).
    appicon = RACINE / "ios/App/App/Assets.xcassets/AppIcon.appiconset"
    if appicon.is_dir():
        # iOS refuse une icône d'application pourvue d'un canal alpha :
        # App Store Connect la rejette, et le simulateur l'ignore.
        icone(1024).convert("RGB").save(appicon / "AppIcon-512@2x.png")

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

    # Icônes et écrans de démarrage Android.
    android_icones()

    print("icônes et écrans de démarrage régénérés")


if __name__ == "__main__":
    main()
