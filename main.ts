let teller = 0
pxtlora.e32Init(
DigitalPin.P8,
DigitalPin.P9,
DigitalPin.P16,
SerialPin.P14,
SerialPin.P15,
BaudRate.BaudRate9600,
false
)
basic.forever(function () {
    teller += 1
    basic.pause(1000)
    pxtlora.e32SendBinary(
    teller
    )
})
