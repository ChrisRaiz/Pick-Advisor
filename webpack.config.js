const
    path = require('path'),
    HtmlWebpackPlugin = require('html-webpack-plugin'),
    CopyPlugin = require("copy-webpack-plugin"),
    { CleanWebpackPlugin } = require('clean-webpack-plugin'),
    OverwolfPlugin = require('./overwolf.webpack');

module.exports = env => ({
    entry: {
        background: './src/background/background.ts',
        desktop: './src/desktop/desktop.ts',
        in_game: './src/in_game/in_game.ts',
        notice: './src/notice_window/notice.ts',
        guide: './src/guide_window/guide.ts',
        pointer: './src/guide_window/pointer.ts',
        marks: './src/guide_window/marks.ts'
    },
    devtool: 'inline-source-map',
    module: {
        rules: [
            {
                test: /\.ts?$/,
                use: 'ts-loader',
                exclude: /node_modules/
            }
        ]
    },
    resolve: {
        extensions: ['.ts', '.js']
    },
    output: {
      path: path.resolve(__dirname, 'dist/'),
      filename: 'js/[name].js'
    },
    plugins: [
        new CleanWebpackPlugin,
        new CopyPlugin({
            patterns: [
                { from: "public", to: "./" },
                // The text reader and its English data, so that nothing is downloaded
                { from: "node_modules/tesseract.js/dist/worker.min.js", to: "ocr" },
                { from: "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", to: "ocr" },
                { from: "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", to: "ocr" }
            ],
        }),
        new HtmlWebpackPlugin({
            template: './src/background/background.html',
            filename: path.resolve(__dirname, './dist/background.html'),
            chunks: ['background']
        }),
        new HtmlWebpackPlugin({
            template: './src/desktop/desktop.html',
            filename: path.resolve(__dirname, './dist/desktop.html'),
            chunks: ['desktop']
        }),
        new HtmlWebpackPlugin({
            template: './src/in_game/in_game.html',
            filename: path.resolve(__dirname, './dist/in_game.html'),
            chunks: ['in_game']
        }),
        new HtmlWebpackPlugin({
            template: './src/notice_window/notice.html',
            filename: path.resolve(__dirname, './dist/notice.html'),
            chunks: ['notice']
        }),
        new HtmlWebpackPlugin({
            template: './src/guide_window/guide.html',
            filename: path.resolve(__dirname, './dist/guide.html'),
            chunks: ['guide']
        }),
        new HtmlWebpackPlugin({
            template: './src/guide_window/pointer.html',
            filename: path.resolve(__dirname, './dist/pointer.html'),
            chunks: ['pointer']
        }),
        new HtmlWebpackPlugin({
            template: './src/guide_window/marks.html',
            filename: path.resolve(__dirname, './dist/marks.html'),
            chunks: ['marks']
        }),
        new OverwolfPlugin(env)
    ]
})
