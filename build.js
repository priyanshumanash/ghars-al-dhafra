const fs=require('fs');
const css=fs.readFileSync('src/style.css','utf8');
const js=fs.readFileSync('src/app.js','utf8');
const qr=fs.readFileSync('src/qrcode.js','utf8');
const html=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ghars Al Dhafra — Plant a tree, grow your coins, come back</title>
<meta name="description" content="Prototype for Tatweer Hackathon Edition 2, Track 2: Community. Visitors buy AED 10 tree tokens in Al Dhafra and earn coins at local stalls that unlock after 3 months.">
<style>
${css}
</style>
</head>
<body>
<div id="app"></div>
<script>
/* qrcode-generator 1.4.4, MIT License, Copyright (c) 2009 Kazuhiko Arase, https://github.com/kazuhikoarase/qrcode-generator */
${qr}
</script>
<script>
${js}
</script>
</body>
</html>
`;
fs.writeFileSync('index.html',html);
console.log('built', html.length);
