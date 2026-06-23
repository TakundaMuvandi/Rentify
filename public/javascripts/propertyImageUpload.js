(function () {
  'use strict'

  const MAX_TOTAL_BYTES = 3.2 * 1024 * 1024
  const MAX_IMAGE_DIMENSION = 1600
  const MIN_QUALITY = 0.46
  const QUALITY_STEP = 0.08

  const imageInputs = document.querySelectorAll('input[type="file"][name="images"]')

  const loadImage = function (file) {
    return new Promise(function (resolve, reject) {
      const image = new Image()
      const url = URL.createObjectURL(file)

      image.onload = function () {
        URL.revokeObjectURL(url)
        resolve(image)
      }

      image.onerror = function () {
        URL.revokeObjectURL(url)
        reject(new Error('Unable to read image.'))
      }

      image.src = url
    })
  }

  const canvasToBlob = function (canvas, type, quality) {
    return new Promise(function (resolve) {
      canvas.toBlob(resolve, type, quality)
    })
  }

  const resizeImage = async function (file, targetBytes) {
    const image = await loadImage(file)
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')

    const render = async function (maxDimension, quality) {
      const scale = Math.min(1, maxDimension / Math.max(image.width, image.height))
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      return canvasToBlob(canvas, 'image/webp', quality)
    }

    let maxDimension = MAX_IMAGE_DIMENSION
    let quality = 0.78
    let blob = await render(maxDimension, quality)

    while (blob && blob.size > targetBytes && (quality > MIN_QUALITY || maxDimension > 640)) {
      if (quality > MIN_QUALITY) {
        quality = Math.max(MIN_QUALITY, quality - QUALITY_STEP)
      } else {
        maxDimension = Math.max(640, Math.floor(maxDimension * 0.82))
        quality = 0.7
      }

      blob = await render(maxDimension, quality)
    }

    if (!blob) {
      blob = await canvasToBlob(canvas, 'image/jpeg', 0.72)
    }

    while (blob && blob.size > targetBytes && maxDimension > 480) {
      maxDimension = Math.max(480, Math.floor(maxDimension * 0.8))
      blob = await render(maxDimension, MIN_QUALITY)
    }

    const outputType = blob.type || 'image/jpeg'
    const extension = outputType === 'image/webp' ? 'webp' : 'jpg'
    const originalName = file.name.replace(/\.[^.]+$/, '')

    return new File([blob], originalName + '.' + extension, {
      type: outputType,
      lastModified: Date.now()
    })
  }

  const setFormBusy = function (form, busy) {
    const buttons = form.querySelectorAll('button[type="submit"], input[type="submit"]')
    buttons.forEach(function (button) {
      button.disabled = busy
      if (button.tagName === 'BUTTON') {
        button.dataset.originalText = button.dataset.originalText || button.textContent
        button.textContent = busy ? 'Preparing images...' : button.dataset.originalText
      }
    })
  }

  imageInputs.forEach(function (input) {
    const form = input.form

    if (!form) {
      return
    }

    form.addEventListener('submit', async function (event) {
      if (form.dataset.imagesPrepared === 'true' || !input.files.length || !form.checkValidity()) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      setFormBusy(form, true)

      try {
        const files = Array.prototype.slice.call(input.files)
        const targetBytes = Math.floor(MAX_TOTAL_BYTES / Math.max(files.length, 1))
        const compressedFiles = []

        for (const file of files) {
          if (!file.type.startsWith('image/')) {
            compressedFiles.push(file)
          } else {
            compressedFiles.push(await resizeImage(file, targetBytes))
          }
        }

        const dataTransfer = new DataTransfer()
        compressedFiles.forEach(function (file) {
          dataTransfer.items.add(file)
        })

        input.files = dataTransfer.files
        form.dataset.imagesPrepared = 'true'
        form.requestSubmit()
      } catch (error) {
        window.alert('One or more images could not be prepared. Please choose a smaller photo and try again.')
        setFormBusy(form, false)
      }
    })

    input.addEventListener('change', function () {
      delete form.dataset.imagesPrepared
    })
  })
})()
