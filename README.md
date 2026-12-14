# Personal website: Anne Zonneveld

GitHub Pages builds this site automatically with Jekyll. You only edit text files.

## Where your content lives

| What                          | File                         |
|-------------------------------|------------------------------|
| Name, links, interests, bio   | `index.md`                   |
| Recent projects (cards)       | `_data/projects.yml`         |
| News (home shows newest 8; all on /news/) | `_data/news.yml` |
| Publications                  | `_data/publications.yml`     |
| Background page (short CV)    | `_data/background.yml`       |
| Photo (square)                | `assets/img/profile.jpg`     |
| Project images, GIF, videos   | `assets/img/projects/`       |
| Publication thumbnails        | `assets/img/publications/`   |
| CV (set `cv:` in `index.md`)  | `assets/pdf/cv.pdf`          |
| Colours and fonts             | `assets/css/style.css`       |
| Interactive card drawings     | `assets/js/illustrations.js` |

Two project cards have interactive drawings, switched on with `illustration:` in
`_data/projects.yml` (`snapshot` or `emd`). For the EMD card, the videos and their
object / scene / action labels are listed under `videos:` in the same file.

Each file has instructions at the top. In the `.yml` files, keep the indentation
(spaces, not tabs) and copy an existing entry when you add a new one.

`_layouts/home.html` is the page template. You normally don't need to touch it.

## Publish on GitHub Pages

1. Create a public GitHub repository named `<your-username>.github.io` (for you: `AnneWZonneveld.github.io`).
2. Push this folder to it:

       git init
       git add .
       git commit -m "Initial website"
       git branch -M main
       git remote add origin https://github.com/<your-username>/<your-username>.github.io.git
       git push -u origin main

3. On GitHub, go to Settings, then Pages, and set Source to "Deploy from a branch", branch `main`, folder `/ (root)`.
4. After a minute or two the site is live at `https://<your-username>.github.io`.
   Each later push rebuilds the site automatically.

## Preview locally (optional)

Install a recent Ruby and Jekyll once:

    brew install ruby
    echo 'export PATH="/opt/homebrew/opt/ruby/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc
    gem install jekyll webrick

Then, in this folder:

    jekyll serve

Open http://localhost:4000. The page rebuilds when you save a file; refresh to see it.
