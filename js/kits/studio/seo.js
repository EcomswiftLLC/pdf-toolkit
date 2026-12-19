// Page copy for the Design Studio tools. Plain and honest: designing is free, exporting is a small one-time payment per design.
// No price appears anywhere here: the exact price is shown only inside the Export dialog, before the visitor pays.
const PRICE = ['How much does it cost?', 'Designing, editing and previewing are free and need no account. Exporting is a small one-time payment per design; you see the exact price before you pay. You pay once, securely through Wix checkout, and can re-download and keep editing that design for 24 hours.'];
const PRIVACY = ['Are my designs uploaded or stored?', 'No. Your design is built in your browser and saved only on your own device so you can come back to it. Images you add are not uploaded to our servers. When you pay, only the order itself goes through Wix checkout.'];
const FONTS = ['Which fonts can I use?', 'About 60 open-licence font families, from refined serifs and clean sans-serifs to scripts and bold display faces. Text is turned into sharp vector outlines, so SVG and PDF files look the same everywhere, with no font to install.'];
const FREE = (what, extra) => [`Is the ${what} free?`, `Designing, editing and previewing are free and need no account. Exporting is a small one-time payment per design; you see the exact price before you pay.${extra ? ' ' + extra : ''}`];

export const DESIGN_SEO = {
  'free-logo-maker': {
    title: 'Logo Maker: Free to Design, Luxury Styles | Ecom Swift LLC',
    description: 'Logo maker with luxury and minimalist samples, premium fonts and icons. Designing is free; you see the price before you export PNG, SVG and PDF files.',
    h1: 'Free Logo Maker',
    intro: 'Logo maker for businesses, shops and creators: type your name, pick a luxury or minimalist sample or start from a blank canvas, and edit every detail with premium fonts, icons, colours and effects. Designing is free. When you are happy, export your logo as PNG, SVG and PDF, or get the complete logo kit with colour, black and white versions, favicons, social images and a brand guide. You see the price before you pay.',
    steps: ['Enter your business name, then choose a luxury or minimalist sample you like. Open Refine to add a tagline, an industry and colours.', 'Edit the text, fonts, colours, icon and layout until it feels right. Everything is free to change and undo.', 'Press Export, check the price, pay securely through Wix checkout, and save your files. Choose the logo kit for the full brand package.'],
    faq: [
      FREE('logo maker', 'You can try every template, font, icon and colour with no account.'),
      ['What do I get when I export a logo?', 'The finished logo in every format the tool offers: high-resolution PNG, transparent PNG, SVG and PDF. You can re-download and keep editing that logo for 24 hours.'],
      ['What is in the logo kit?', 'Your logo in full colour, black and white, an icon-only version when your design has a mark, a favicon set, social profile images and cover banners, business card and letterhead PDFs, and a one-page brand guide with your colours and fonts. The kit stays available to download for 7 days.'],
      ['What are the luxury and minimalist logo samples?', 'A set of editable luxury and minimalist logo designs: wordmarks, monograms, stacked and horizontal lockups and simple line marks. Each one uses your own business name, and you can change anything about it.'],
      ['Can I use the logo for my business?', 'Yes. You can use the files you export for your business, online and in print. We cannot check whether a similar name or logo is already registered by someone else, so search the trademark database for your country before you register a brand.'],
      FONTS, PRIVACY, PRICE,
    ],
    related: ['free-flyer-maker', 'free-poster-maker', 'meme-sticker-maker', 'website-cms-detector'],
  },
  'free-flyer-maker': {
    title: 'Flyer Maker: Free to Design, Print-Ready | Ecom Swift LLC',
    description: 'Flyer maker with premium templates for events, sales, restaurants and more. Add QR codes and photos; you see the price before you export a print-ready PDF.',
    h1: 'Free Flyer Maker',
    intro: 'Flyer maker for events, sales, openings, menus, classes and promotions. Start from a premium template or a blank page in US Letter, A4, A5, DL or social sizes, then add your text, photos, shapes, icons and a working QR code. Designing is free. When it is ready, export a print-ready PDF with bleed and crop marks, plus PNG and JPG. You see the price before you pay.',
    steps: ['Choose a template that fits your event or offer, or start from a blank page.', 'Replace the text, add your photo or logo, and place a QR code that links to your website or booking page.', 'Press Export, check the price, pay securely through Wix checkout, and save the print-ready files.'],
    faq: [
      FREE('flyer maker', 'An export includes the print-ready PDF, PNG and JPG files.'),
      ['Can I print the flyer at a print shop?', 'Yes. The PDF is vector and can include bleed and crop marks, which print shops ask for. Choose the bleed option when you export and check the shop\'s own size rules.'],
      ['Can I add a QR code?', 'Yes. Add a QR code from the Elements panel and type a web address, phone number or text. It is made in your browser and scans from the printed page.'],
      ['Which sizes are available?', 'US Letter, A4, A5, half-letter, DL, and square and story sizes for social posts, plus a custom size.'],
      ['Can I use my own photos and logo?', 'Yes. Drag PNG, JPG, SVG or WebP files onto the page. They stay on your device and are not uploaded.'],
      FONTS, PRIVACY, PRICE,
    ],
    related: ['free-poster-maker', 'free-logo-maker', 'meme-sticker-maker', 'website-seo-checker'],
  },
  'free-poster-maker': {
    title: 'Poster Maker: Free to Design, Print-Ready | Ecom Swift LLC',
    description: 'Poster maker with designer templates in sizes up to 24 x 36 inches. Edit text, images and QR codes; you see the price before you export a print-ready PDF.',
    h1: 'Free Poster Maker',
    intro: 'Poster maker for events, shops, gigs, classes, quotes and art prints. Choose a designer template in sizes from 11 x 17 to 24 x 36 inches, A3 and A2, then change the words, fonts, colours and images. Designing is free. When it is ready, export a sharp, print-ready PDF and a high-resolution PNG. You see the price before you pay.',
    steps: ['Pick a designer template that matches your message, then choose the poster size.', 'Edit the headline, details and colours, and add your own images or a QR code.', 'Press Export, check the price, pay securely through Wix checkout, and save the print-ready files.'],
    faq: [
      FREE('poster maker', 'An export includes the print-ready PDF, PNG and JPG files.'),
      ['What poster sizes can I make?', 'Common print sizes such as 11 x 17, 16 x 20, 18 x 24 and 24 x 36 inches, A3, A2 and A1, plus social and custom sizes.'],
      ['Will a large poster print sharply?', 'The PDF is vector, so text and shapes stay sharp at any print size. Photos are only as sharp as the pictures you add, so use large originals for big prints.'],
      ['Can I use my own photos?', 'Yes. Add PNG, JPG, SVG or WebP files. They stay on your device and are not uploaded.'],
      ['Can I print the poster anywhere?', 'Yes. Take the PDF to any print shop or print at home on a printer that supports the size. Check the shop\'s guidance on bleed and colour.'],
      FONTS, PRIVACY, PRICE,
    ],
    related: ['free-flyer-maker', 'free-logo-maker', 'meme-sticker-maker', 'website-speed-checker'],
  },
  'meme-sticker-maker': {
    title: 'Meme and Sticker Maker: Free to Design | Ecom Swift LLC',
    description: 'Meme and sticker maker: add bold captions, emoji art and die-cut outlines to photos. Designing is free; you see the price before you export.',
    h1: 'Meme and Sticker Maker',
    intro: 'Meme and sticker maker: add a photo, write a bold caption in classic meme style or a modern style, then add emoji-style art, speech bubbles and a die-cut outline to turn it into a sticker. Designing is free. When it is ready, export a transparent PNG, a meme image or a 512 x 512 WhatsApp-size sticker. You see the price before you pay.',
    steps: ['Add a photo, or start from sticker art and a blank canvas.', 'Write your caption, pick a style, then add a die-cut outline, emoji art or effects.', 'Press Export, check the price, pay securely through Wix checkout, and save your meme or sticker.'],
    faq: [
      FREE('meme and sticker maker'),
      ['Can I make WhatsApp stickers?', 'You can export a 512 x 512 sticker image sized for WhatsApp sticker packs. Adding it to a pack is done in a sticker pack app on your phone.'],
      ['How does the sticker outline work?', 'The tool draws a clean border around the shape of your picture and adds a soft shadow, like a die-cut sticker. Pictures with a transparent background give the best result, and you can remove a plain background in the editor.'],
      ['Can I use classic meme text?', 'Yes. Pick a meme caption style with white letters and a black outline, or choose a more modern style, and place the text at the top and bottom.'],
      ['Are my photos uploaded?', 'No. Pictures stay in your browser on your own device.'],
      FONTS, PRICE,
    ],
    related: ['free-logo-maker', 'free-poster-maker', 'free-flyer-maker', 'website-status-checker'],
  },
};
