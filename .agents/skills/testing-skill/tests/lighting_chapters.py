"""Encode the six cumulative Renderer 2D recordings using the same camera and swing phase."""

import subprocess

from hidden_process import hidden_process_options


# The first four seconds reveal the next full frame from left to right.
# Then compare the same local area, with the previous state always on the left.
# The final camera returns to normal storm timing for six uninterrupted seconds.
CHAPTERS = [
    ("base", "dim", "base", "dimFox", "baseFox", 382, 2),
    ("point", "base", "point", "baseFox", "pointFox", 382, 4),
    ("normal", "point", "normal", "smooth", "relief", 318, 4),
    ("mask", "normal", "mask", "normalFox", "maskFox", 382, 4),
    ("emission", "mask", "emission", "darkShop", "glass", 332, 4),
    ("final", "emission", "all", "glass", "detail", 332, 2),
]
FRAME_BYTES = 1920 * 1080 * 3


def verify_receivers(folder):
    def rgb(clip):
        with (folder / (clip + ".rgb")).open("rb") as stream:
            return stream.read(FRAME_BYTES)

    off, point, normal, peak, glow, final = map(rgb, ("base", "point", "normal", "mask", "emission", "all"))
    for a, b, label, x, y, width, height, minimum in (
        (off, point, "cheek", 660, 706, 18, 18, 120),
        (off, point, "road", 757, 904, 18, 18, 120),
        (off, point, "door", 1691, 609, 18, 18, 0),
        (normal, peak, "courier", 482, 614, 310, 321, 1000),
        (normal, peak, "bell", 215, 430, 98, 99, 50),
        (normal, peak, "shelf", 1030, 495, 110, 100, 0),
        (peak, glow, "window", 1400, 230, 140, 115, 3000),
        (glow, final, "lit door", 1700, 570, 102, 110, 1000),
    ):
        red = (3 * (row * 1920 + col) for row in range(y, y + height) for col in range(x, x + width))
        changed = sum(abs(b[i] - a[i]) > 25 for i in red)
        if changed < minimum or (not minimum and changed):
            raise RuntimeError(f"Unexpected {label} response, {changed} pixels changed")
    if sum(abs(a - b) > 12 for a, b in zip(point[600 * 5760::9], normal[600 * 5760::9])) < 500:
        raise RuntimeError("The normal map did not change the lit surfaces")


def encode_playback(lab):
    camera = lab.parent / "camera"
    for clip in {item for data in CHAPTERS for item in data[1:5]} | {"final"}:
        frames = 180 if clip == "final" else 60
        if (camera / f"{clip}.rgb").stat().st_size != frames * FRAME_BYTES:
            raise RuntimeError(f"Incomplete camera recording for {clip}")
    verify_receivers(camera)
    command = ["ffmpeg", "-nostdin", "-v", "error", "-n"]
    raw = ["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "1920x1080", "-framerate", "30"]
    for name, before, after, left, right, x, seconds in CHAPTERS:
        sources = []
        for label, loops in ((before, 2), (after, 2), (left, seconds // 2), (right, seconds // 2),
                             ("final" if name == "final" else after, 1)):
            sources += ["-stream_loop", str(loops - 1), *raw, "-i", str(camera / f"{label}.rgb")]
        # Offset the second source by the identical number of frames. Without the
        # trim the lantern jumps as the moving divider passes through its wick.
        graph = (
            "[0:v]format=gbrp[a];[1:v]trim=start_frame=24,setpts=PTS-STARTPTS,format=gbrp[b];"
            "[a][b]xfade=transition=wiperight:duration=2.4:offset=0.8,trim=end_frame=120[reveal];"
            "color=c=0xffebcc:s=4x1080:d=4:r=30,format=gbrp[line];"
            "[reveal][line]overlay=x='(t-0.8)*800-2':y=0:format=gbrp:enable='between(t,0.8,3.2)'[wide];"
            f"[2:v]crop=960:1080:{x}:0[l];[3:v]crop=960:1080:{x}:0[r];"
            "[l][r]hstack,drawbox=x=958:y=0:w=4:h=ih:color=0xffebcc@0.9:t=fill,format=gbrp[detail];"
            "[4:v]format=gbrp[result];[wide][detail][result]concat=n=3:v=1:a=0,"
            "scale=1440:810:flags=lanczos:out_color_matrix=bt709,setsar=1,format=yuv420p"
        )
        subprocess.run([*command, *sources, "-filter_complex_threads", "3", "-filter_complex", graph,
                        "-an", "-r", "30", "-c:v", "libx264", "-threads", "6", "-preset", "medium",
                        "-crf", "22", "-g", "60", "-color_primaries", "bt709", "-color_trc", "bt709",
                        "-colorspace", "bt709", "-movflags", "+faststart", str(lab / f"{name}.mp4")],
                       check=True, timeout=180, **hidden_process_options())

    posters = lab / "plates"
    posters.mkdir(exist_ok=True)
    for name, _, source, *_ in CHAPTERS:
        png = subprocess.check_output([*command, *raw, "-i", str(camera / f"{source}.rgb"),
                                       "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"],
                                      timeout=30, **hidden_process_options())
        subprocess.run(["cwebp", "-quiet", "-resize", "1440", "810", "-q", "79", "-o",
                        str(posters / f"{name}.webp"), "--", "-"], input=png, check=True,
                       timeout=45, **hidden_process_options())
