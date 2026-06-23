(function () {
  'use strict'

  // Apply Bootstrap validation styles to forms marked by the server templates.
  const forms = document.querySelectorAll('.validated-form')

  // Prevent invalid forms from submitting and reveal field-level feedback.
  Array.prototype.slice.call(forms)
    .forEach(function (form) {
      form.addEventListener('submit', function (event) {
        if (!form.checkValidity()) {
          event.preventDefault()
          event.stopPropagation()
        }

        form.classList.add('was-validated')
      }, false)
    })

  // Fade flash messages out after a short pause, while still allowing manual close.
  const flashMessages = document.querySelectorAll('.flash-message')

  flashMessages.forEach(function (message) {
    window.setTimeout(function () {
      const alert = bootstrap.Alert.getOrCreateInstance(message)
      alert.close()
    }, 4500)
  })
})()
