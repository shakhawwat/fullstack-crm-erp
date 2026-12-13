module.exports = [
  {
    files: ['backend/**/*.js'],
    ignores: ['backend/node_modules/**'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: { console:'readonly', process:'readonly', Buffer:'readonly', __dirname:'readonly', setTimeout:'readonly', clearTimeout:'readonly', URL:'readonly' } },
    rules: {
      'no-undef':'error','no-unreachable':'error','no-dupe-keys':'error','no-redeclare':'error','no-constant-condition':'error','no-self-assign':'error','no-unexpected-multiline':'error','valid-typeof':'error'
    }
  },
  {
    files: ['js/app.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { window:'readonly', document:'readonly', localStorage:'readonly', sessionStorage:'readonly', fetch:'readonly', alert:'readonly', confirm:'readonly', bootstrap:'readonly', Chart:'readonly', BarcodeDetector:'readonly', jsQR:'readonly', AudioContext:'readonly', webkitAudioContext:'readonly', navigator:'readonly', URL:'readonly', Blob:'readonly', FileReader:'readonly', Image:'readonly', setTimeout:'readonly', clearTimeout:'readonly', setInterval:'readonly', clearInterval:'readonly', console:'readonly', HTMLElement:'readonly', Node:'readonly', Event:'readonly', FormData:'readonly', CSS:'readonly', URLSearchParams:'readonly', createImageBitmap:'readonly', requestAnimationFrame:'readonly', location:'readonly', prompt:'readonly' } },
    rules: {
      'no-undef':'error','no-unreachable':'error','no-dupe-keys':'error','no-redeclare':'error','no-constant-condition':'error','no-self-assign':'error','no-unexpected-multiline':'error','valid-typeof':'error'
    }
  }
];
