# gif.sh <in.mp4> <out.gif> [width]
w=${3:-390}
ffmpeg -y -loglevel error -i "$1" -vf "fps=24,scale=$w:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle" "$2"
