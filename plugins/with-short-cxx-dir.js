// Windows: native C++ builds (Reanimated, Worklets…) put object files under
// <module>/android/.cxx/... + the full source path, which passes the 260-char MAX_PATH limit
// when the project lives in a deep folder. Move each module's CMake staging dir to <drive>:\.cxx\<module>.
const { withProjectBuildGradle } = require('expo/config-plugins');

const MARKER = '// duogym: short CMake staging dir';
const SNIPPET = `
${MARKER}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  subprojects { sub ->
    ['com.android.library', 'com.android.application'].each { id ->
      sub.plugins.withId(id) {
        sub.android.externalNativeBuild.cmake.buildStagingDirectory =
          new File(rootDir.toPath().root.toFile(), ".cxx/\${sub.name}")
      }
    }
  }
}
`;

module.exports = (config) =>
  withProjectBuildGradle(config, (cfg) => {
    const c = cfg.modResults.contents;
    // Must run before expo-root-project, which evaluates the module projects.
    if (!c.includes(MARKER)) cfg.modResults.contents = c.replace('apply plugin: "expo-root-project"', `${SNIPPET}\napply plugin: "expo-root-project"`);
    return cfg;
  });
