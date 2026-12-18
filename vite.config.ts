export default {
  base: '/gift-for-iim/',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core\.js/ },
            { name: 'webgl', test: /three\.module\.js/ },
          ],
        },
      },
    },
  },
}
