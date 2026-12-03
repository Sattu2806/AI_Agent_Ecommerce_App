# Demo images for "Make product with AI"

With `IMAGE_GENERATION=mock` in `server/.env`, "Make product with AI" doesn't call a paid
image model. The title, description, category and price still come from the AI (Gemini
looks at your photo); the extra product images come from this folder.

## Add your images

Make one folder per product, with 3-5 images in each (jpg, png, webp or gif):

```
server/mock-images/
  shoes/          1.png 2.png 3.png 4.png
  headphones/     1.jpg 2.jpg 3.jpg
  default/        1.jpg 2.jpg 3.jpg      <- used when nothing else matches
```

The folder is picked by:

1. **The uploaded file's name**: uploading `shoes.jpg` or `red-shoes.png` uses `shoes/`
2. **The title the AI wrote**: a title with "Headphones" in it uses `headphones/`
3. **Otherwise** `default/`

Images are used in name order (`1`, `2`, `3`, …), up to 5. They are uploaded to
Cloudinary if it's configured, otherwise saved in `server/uploads`.

`MOCK_IMAGE_DELAY_MS` (default `8000`) adds a short wait so it looks like real generation.

Everything in this folder except this README is gitignored.
