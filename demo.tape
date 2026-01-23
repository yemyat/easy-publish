# VHS Demo for Easy Publish
Output demo.gif

Set FontSize 16
Set Width 800
Set Height 400
Set Theme "Catppuccin Mocha"

Type "# Easy Publish - Upload files to Cloudflare R2"
Enter
Sleep 500ms

Type "# Create a file and publish it"
Enter
Sleep 500ms

Type "echo 'Hello from Easy Publish!' > hello.txt"
Enter
Sleep 500ms

Type "npx easy-publish hello.txt"
Enter
Sleep 3s

Type "# The URL is copied to clipboard!"
Enter
Sleep 1s

Type "rm hello.txt"
Enter
Sleep 500ms
