'use strict';

// Bundles the kit:  node build.js [--watch]
//   dist/kit.bundle.js   one IIFE: it defines every knx-* element and puts window.KnxKit on the page
//   dist/fa/             Font Awesome 4.7 (css + fonts): the kit's icons are `<i class="fa fa-...">`; a host that has Font Awesome already (Node-RED does) does not need it

const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const options = { entryPoints: [path.join(__dirname, 'src', 'index.js')], bundle: true, format: 'iife', target: 'es2022', outfile: path.join(__dirname, 'dist', 'kit.bundle.js'), logLevel: 'info', legalComments: 'none' };

function copyIcons() {
    const from = path.join(__dirname, 'node_modules', 'font-awesome');
    const to = path.join(__dirname, 'dist', 'fa');
    if (!fs.existsSync(from)) return;
    fs.mkdirSync(path.join(to, 'css'), { recursive: true });
    fs.mkdirSync(path.join(to, 'fonts'), { recursive: true });
    fs.copyFileSync(path.join(from, 'css', 'font-awesome.min.css'), path.join(to, 'css', 'font-awesome.min.css'));
    fs.readdirSync(path.join(from, 'fonts')).forEach((f) => fs.copyFileSync(path.join(from, 'fonts', f), path.join(to, 'fonts', f)));
}

if (process.argv.includes('--watch')) esbuild.context(options).then((ctx) => { copyIcons(); return ctx.watch(); });
else esbuild.build(options).then(() => { copyIcons(); console.log('kit built'); }).catch(() => process.exit(1));
