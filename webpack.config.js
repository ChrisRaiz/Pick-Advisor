const
    path = require('path'),
    HtmlWebpackPlugin = require('html-webpack-plugin'),
    CopyPlugin = require("copy-webpack-plugin"),
    { CleanWebpackPlugin } = require('clean-webpack-plugin'),
    MiniCssExtractPlugin = require('mini-css-extract-plugin'),
    OverwolfPlugin = require('./overwolf.webpack');

module.exports = (env, { mode }) => ({
    entry: {
        background: './src/windows/background/background.ts',
        desktop: './src/windows/desktop/desktop.tsx',
        in_game: './src/windows/in-game/in-game.ts',
        notice: './src/windows/notice/notice.ts',
        guide: './src/windows/guide/guide.ts',
        pointer: './src/windows/guide/pointer.ts',
        marks: './src/windows/guide/marks.ts'
    },
    // Source maps would triple the size of a release
    devtool: mode === 'production' ? false : 'inline-source-map',
    // The app loads from disk, so webpack's limits for websites don't apply
    performance: { hints: false },
    module: {
        rules: [
            {
                test: /\.tsx?$/,
                use: 'ts-loader',
                exclude: /node_modules/
            },
            {
                test: /\.css$/,
                use: [
                    // The styles are in css/, one folder below what they load
                    { loader: MiniCssExtractPlugin.loader, options: { publicPath: '../' } },
                    'css-loader',
                    { loader: 'postcss-loader', options: { postcssOptions: { plugins: ['@tailwindcss/postcss'] } } }
                ]
            },
            {
                test: /\.woff2$/,
                type: 'asset/resource',
                generator: { filename: 'fonts/[name][ext]' }
            }
        ]
    },
    resolve: {
        extensions: ['.tsx', '.ts', '.js']
    },
    output: {
      path: path.resolve(__dirname, 'dist/'),
      filename: 'js/[name].js',
      // Pages sit at the top of dist, and load later parts from there
      publicPath: ''
    },
    plugins: [
        new CleanWebpackPlugin,
        new MiniCssExtractPlugin({ filename: 'css/[name].css' }),
        new CopyPlugin({
            patterns: [
                { from: "public", to: "./" },
                // The text reader and its English data, so that nothing is downloaded
                { from: "node_modules/tesseract.js/dist/worker.min.js", to: "ocr" },
                { from: "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", to: "ocr" },
                { from: "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", to: "ocr" },
                // Its licence has to come with the font
                { from: "node_modules/@fontsource/barlow/LICENSE", to: "fonts/LICENSE.txt", toType: "file" }
            ],
        }),
        new HtmlWebpackPlugin({
            template: './src/windows/background/background.html',
            filename: path.resolve(__dirname, './dist/background.html'),
            chunks: ['background']
        }),
        new HtmlWebpackPlugin({
            template: './src/windows/desktop/desktop.html',
            filename: path.resolve(__dirname, './dist/desktop.html'),
            chunks: ['desktop']
        }),
        new HtmlWebpackPlugin({
            template: './src/windows/in-game/in-game.html',
            filename: path.resolve(__dirname, './dist/in_game.html'),
            chunks: ['in_game']
        }),
        new HtmlWebpackPlugin({
            template: './src/windows/notice/notice.html',
            filename: path.resolve(__dirname, './dist/notice.html'),
            chunks: ['notice']
        }),
        new HtmlWebpackPlugin({
            template: './src/windows/guide/guide.html',
            filename: path.resolve(__dirname, './dist/guide.html'),
            chunks: ['guide']
        }),
        new HtmlWebpackPlugin({
            template: './src/windows/guide/pointer.html',
            filename: path.resolve(__dirname, './dist/pointer.html'),
            chunks: ['pointer']
        }),
        new HtmlWebpackPlugin({
            template: './src/windows/guide/marks.html',
            filename: path.resolve(__dirname, './dist/marks.html'),
            chunks: ['marks']
        }),
        new OverwolfPlugin(env)
    ]
})
