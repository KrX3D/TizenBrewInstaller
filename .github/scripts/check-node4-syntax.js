// Run with Node 4.4.3 (the Tizen 5.5 service runtime): compiles each file
// without running it, so ES2015+ syntax that Node 4 can't parse fails here
// instead of on the TV. Syntax only; missing runtime APIs are not caught.
var fs = require('fs');
var vm = require('vm');

var files = process.argv.slice(2);
var bad = 0;
files.forEach(function (f) {
    try {
        new vm.Script(fs.readFileSync(f, 'utf8'), { filename: f });
        console.log('OK ' + f + ' compiles on Node ' + process.version);
    } catch (e) {
        bad++;
        console.log('::error file=' + f + '::Node ' + process.version + ' cannot parse it: ' + e.message);
        console.log(e.stack);
    }
});
process.exit(bad || !files.length ? 1 : 0);
