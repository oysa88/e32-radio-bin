const enum UartBaud {
    //% block="1.2K"
    BaudRate1200 = "0",
    //% block="2.4K"
    BaudRate2400 = "1",
    //% block="4.8K"
    BaudRate4800 = "2",
    //% block="9.6K"
    BaudRate9600 = "3",
    //% block="19.2K"
    BaudRate19200 = "4",
    //% block="38.4K"
    BaudRate38400 = "5",
    //% block="57.6K"
    BaudRate57600 = "6",
    //% block="115.2K"
    BaudRate115200 = "7"
}

const enum AirBaud {
    //% block="0.3K"
    BaudRate300 = "0",
    //% block="1.2K"
    BaudRate1200 = "1",
    //% block="2.4K"
    BaudRate2400 = "2",
    //% block="4.8K"
    BaudRate4800 = "3",
    //% block="9.6K"
    BaudRate9600 = "4",
    //% block="19.2K"
    BaudRate19200 = "5"
}

/**
 * pxt-lora block
 */
//% weight=100 color=#00cc00 icon="\uf012" block="E32 Radio"
namespace pxtlora {

    /**
     * E32 Pin Config class
     */
    export class E32PinConfig {
        m0: DigitalPin;
        m1: DigitalPin;
        aux: DigitalPin;
        tx: SerialPin;
        rx: SerialPin;
        baud: BaudRate;
        config: boolean;
    }

    let e32Pins = new E32PinConfig();

    let initialized = false;
    function init() {
        if (initialized) return;
        initialized = true;
    }

    let onReceivedStringHandler: (receivedString: string) => void;

    serial.onDataReceived(serial.delimiters(Delimiters.NewLine), function () {
        if (e32Pins.config == false) {
            let str: string = serial.readString()
            onReceivedStringHandler(str)
        }
    })


    // ==========================================================================
    // Internal Functions
    // ==========================================================================

    /**
     * e32auxTimeout
     */
    function e32auxTimeout(value: number) {
        basic.pause(value)
        if (auxPin() == 0) {
            basic.showIcon(IconNames.Angry)
            basic.clearScreen()
        }
    }


    /**
     * decToHexString
     *
     * https://stackoverflow.com/questions/50967455/from-decimal-to-hexadecimal-without-tostring
     */
    function decToHexString(int: number, base: number): string {
        //        let letters = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z"];
        let letters = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "A", "B", "C", "D", "E", "F"];
        let returnVal = "";
        if (base > 1 && base < 37) {
            while (int != 0) {
                let rest = int % base;
                int = Math.floor(int / base);
                returnVal = letters[rest] + returnVal;
            }
        }
        if (returnVal == "") {
            returnVal = "0"
        }
        if (returnVal.length == 1) {
            returnVal = "0" + returnVal
        }
        return returnVal;
    }

    /**
     * decToBcd
    */
    function decToBcd(value: number): number {
        return (Math.floor(value / 10) << 4) + (value % 10)
    }

    /**
     * bcdToDec
    */
    function bcdToDec(value: number): number {
        return Math.floor(value / 16) * 10 + (value % 16)
    }

    /**
     * errorHalt
    */
    function errorHalt(errno: number) {
        while (true) {
            basic.showIcon(IconNames.Sad);
            basic.pause(2000)
            basic.showString("E32:" + convertToText(errno));
        }
    }

    /**
     * buffer2string
    */
    function buffer2string(buf: Buffer): string {
        let str: string = "";
        let recArray = buf.toArray(NumberFormat.UInt8LE)
        for (let idx = 0; idx <= recArray.length - 1; idx++) {
            str = str + (decToHexString(recArray[idx], 16) + " ")
        }
        return str;
    }


    // ==========================================================================
    // Export Functions.
    // ==========================================================================


    /**
     * Registers code to run when the radio receives a string.
     */
    //% help=radio/on-received-string
    //% block="når e32radio mottar" blockGap=16
    //% useLoc="E32LORA.onDataPacketReceived" draggableParameters=reporter
    //% group="Kommunikasjon"
    //% weight=90
    export function onReceivedString(cb: (receivedString: string) => void) {
        init();
        onReceivedStringHandler = cb;
    }

    /**
     * e32SendString
     */
    //% block
    //% weight=100
    //% block="E32 Send tekst: | %str"
    //% group="Kommunikasjon"
    export function e32SendString(str: string) {
        if (e32Pins.config == false) {
            setNormalMode()
            serial.writeLine(str)
        }
    }

    /**
     * e32SendStringFixed
     */
    //% block
    //% weight=95
    //% block="E32 Send tekst: | %str Til adresse: %addr Kanal: %channel"
    //% addr.defl=0 addr.min=0 addr.max=65535 channel.min=0 channel.max=31 channel.defl=15
    //% group="Kommunikasjon"
    export function e32SendStringFixed(str: string, addr: number, channel: number) {

        // Parameters check. Halt if errors found.
        let addrString: string = "";
        if (addr < 0 || addr > 65535) {
            errorHalt(11);
        }
        if (channel < 0 || channel > 31) {
            errorHalt(12);
        }

        if (addr <= 255) {
            addrString = "00" + decToHexString(addr, 16);
        }
        else if (addr <= 65535) {
            let lo: NumberFormat.UInt8LE = addr & 0xff;
            let hi: NumberFormat.UInt8LE = (addr & 0xff00) >> 8;
            addrString = decToHexString(hi, 16) + decToHexString(lo, 16);
        }

        let byte3String: string = decToHexString(channel & 0x1f, 16); // 0x00...0x1f

        let cmdBuffer = Buffer.fromHex(addrString + byte3String)

        if (e32Pins.config == false) {
            setNormalMode()
            serial.writeBuffer(cmdBuffer)
            serial.writeLine(str)
        }
    }

    /**
    * e32Init
    */
    //% weight=100
    //% block="E32 radio pin konfigurasjon:|M0: %m0 M1: %m1 AUX: %aux|TX: %tx RX: %rx BAUD: %baud Konfigurasjonsmodus: %ConfigMode"
    //% m0.defl=DigitalPin.P8 m1.defl=DigitalPin.P9 aux.defl=DigitalPin.P16 tx.defl=SerialPin.P14 rx.defl=SerialPin.P15 baud.defl=BaudRate.BaudRate9600 ConfigMode.defl=false
    //% group="Oppsett"
    export function e32Init(m0: DigitalPin, m1: DigitalPin, aux: DigitalPin, tx: SerialPin, rx: SerialPin, baud: BaudRate, ConfigMode: boolean) {

        serial.redirect(rx, tx, baud)

        e32Pins.m0 = m0;
        e32Pins.m1 = m1;
        e32Pins.aux = aux;
        e32Pins.tx = tx;
        e32Pins.rx = rx;
        e32Pins.baud = baud;

        e32Pins.config = ConfigMode;
        if (e32Pins.config) {
            setSetupMode()
        }
        else {
            setNormalMode()
        }
    }


    /**
     * setSetupMode
     */
    //% block="start oppsettmodus"
    //% weight=42
    //% group="Oppsett"
    export function setSetupMode() {
        pins.digitalWritePin(e32Pins.m0, 1)
        pins.digitalWritePin(e32Pins.m1, 1)
        e32auxTimeout(100)
    }

    /**
     * setNormalMode
     */
    //% block="start normalmodus"
    //% weight=40
    //% group="Oppsett"
    export function setNormalMode() {
        pins.digitalWritePin(e32Pins.m0, 0)
        pins.digitalWritePin(e32Pins.m1, 0)
        e32auxTimeout(100)
    }

    /**
     * auxPin
     */
    //% block=
    //% weight=38
    //% group="Status"
    export function auxPin() {
        return pins.digitalReadPin(e32Pins.aux)
    }

    /**
     * e32version
     */
    //% block="E32 versjon"
    //% group="Status"
    //% weight=36
    export function e32version(): string {
        let rcvData: Buffer = null
        let params = ""

        setSetupMode()
        let dataToSend2 = Buffer.fromHex("c3c3c3")
        serial.writeBuffer(dataToSend2)
        rcvData = serial.readBuffer(4)

        let recArray = rcvData.toArray(NumberFormat.UInt8LE)
        for (let idx = 0; idx <= recArray.length - 1; idx++) {
            params = "" + params + ("" + decToHexString(recArray[idx], 16) + " ")
        }
        setNormalMode()
        return params
    }

    /**
     * e32parameters
     */
    //% block="E32 parametere"
    //% group="Status"
    //% weight=34
    export function e32parameters() {
        let rcvData: Buffer = null
        rcvData = Buffer.create(6)

        let params = ""

        setSetupMode()
        e32auxTimeout(200)

        let dataToSend = Buffer.fromHex("c1c1c1")
        serial.writeBuffer(dataToSend)

        rcvData = serial.readBuffer(6)

        let recArray = rcvData.toArray(NumberFormat.UInt8LE)
        for (let idx = 0; idx <= recArray.length - 1; idx++) {
            params = "" + params + ("" + decToHexString(recArray[idx], 16) + " ")
        }
        setNormalMode()
        e32auxTimeout(200)
        return params
    }


    /**
     * e32reset
     */
    //% block="E32 restart"
    //% group="Oppsett"
    //% weight=34
    export function e32reset() {
        setSetupMode()
        let dataToSend = Buffer.fromHex("c4c4c4")
        serial.writeBuffer(dataToSend)
        setNormalMode()
        e32auxTimeout(100)
    }


    /**
     * e32config
     */
    //% weight=90
    //% block="Sett E32 radiomodul konfigurasjon: | Adresse: %addr Kanal: %channel Låst: %fixedm UART BAUD: %ubaud LUFT BAUD: %airbaud Effekt: %pwr Lagre konfigurasjon: %save"
    //% addr.defl=0 addr.min=0 addr.max=65535 channel.min=0 channel.max=31 channel.defl=15 fixedm.defl=false ubaud.defl=UartBaud.BaudRate9600 airbaud.defl=AirBaud.BaudRate2400 pwr.defl=0 pwr.min=0 pwr.max=3 save.defl=false
    //% group="Oppsett"
    export function e32config(addr: number, channel: number, fixedm: boolean, ubaud: UartBaud, airbaud: AirBaud, pwr: number, save: boolean) {

        if (e32Pins.config == false) {
            return;
        }

        // Parameters check. Halt if errors found.
        let addrString: string = "";
        if (addr < 0 || addr > 65535) {
            errorHalt(11);
        }
        if (channel < 0 || channel > 31) {
            errorHalt(12);
        }
        if (pwr < 0 || pwr > 3) {
            errorHalt(13);
        }

        if (addr <= 255) {
            addrString = "00" + decToHexString(addr, 16);
        }
        else if (addr <= 65535) {
            let lo: NumberFormat.UInt8LE = addr & 0xff;
            let hi: NumberFormat.UInt8LE = (addr & 0xff00) >> 8;
            addrString = decToHexString(hi, 16) + decToHexString(lo, 16);
        }

        let byte1: NumberFormat.UInt8LE = 0;
        if (save == true) {
            byte1 = 0xc0; // Save the parameters when power down
        }
        else {
            byte1 = 0xc2; // Do not save the parameters when power down
        }
        let byte1String: string = decToHexString(byte1, 16);

        let _uartbaud: NumberFormat.UInt8LE = parseInt(ubaud);
        let _airbaud: NumberFormat.UInt8LE = parseInt(airbaud);

        let byte3: NumberFormat.UInt8LE = ((_uartbaud << 3) + _airbaud) & 0x3f; // UART mode protection: 8N1 only available
        let byte3String: string = decToHexString(byte3, 16);

        let byte4String: string = decToHexString(channel & 0x1f, 16); // 0x00...0x1f

        let _power: NumberFormat.UInt8LE = pwr;
        let byte5: NumberFormat.UInt8LE;

        // Set wireless wake-up time to default (250mc)
        // Set TXD and AUX push-pull outputs to default (internal pull-up resistor)
        // Turn on FEC (default)
        if (fixedm == true) {
            byte5 = 0xc4 + _power;
        }
        else {
            byte5 = 0x44 + _power;
        }
        let byte5String = decToHexString(byte5, 16);
        let cmdBuffer = Buffer.fromHex(byte1String + addrString + byte3String + byte4String + byte5String)

        setSetupMode()
        e32auxTimeout(100)
        serial.writeBuffer(cmdBuffer)
        basic.pause(10)
        setNormalMode()
        e32auxTimeout(100)
    }


    // ==========================================================================
    // Advanced Export Functions
    // ==========================================================================

    /**
     * hexString
     */
    //% block
    //% weight=20
    //% advanced=true
    export function hexString(value: number): string {
        return decToHexString(value, 16)
    }

    /**
     * binaryString
     */
    //% block
    //% weight=19
    //% advanced=true
    export function binaryString(value: number): string {
        return decToHexString(value, 2)
    }

    /**
     * decimalString
     */
    //% block
    //% weight=18
    //% advanced=true
    export function decimalString(value: number): string {
        return decToHexString(value, 10)
    }


    // Startbyte og max variabler
    const BIN_START = 0xAA
    const BIN_MAX = 20
    const FACTOR = 1000

    let binSeq = 0
    let binRxBuffer = pins.createBuffer(0)
    let binHandler: (values: number[]) => void = null

    // =====================================================================
    // HJELPEFUNKSJONER
    // =====================================================================
    function binChecksum(buf: Buffer): number {
        let s = 0
        for (let i = 0; i < buf.length; i++) s += buf[i]
        return s & 0xFF
    }

    

    // =====================================================================
    // SEND BINÆR MED ➕
    // =====================================================================
    /**
     * Send opptil 20 variabler via E32
     */
    //% block="E32 send variabler %v0"
    //% expandableArgumentMode="toggle"
    //% group="Binær"
    //% weight=100
    export function e32SendBinary(
        v0: number,
        v1?: number, v2?: number, v3?: number, v4?: number,
        v5?: number, v6?: number, v7?: number, v8?: number, v9?: number,
        v10?: number, v11?: number, v12?: number, v13?: number, v14?: number,
        v15?: number, v16?: number, v17?: number, v18?: number, v19?: number
    ) {
        if (e32Pins.config) return

        setNormalMode()

        let values = [
            v0, v1, v2, v3, v4, v5, v6, v7, v8, v9,
            v10, v11, v12, v13, v14, v15, v16, v17, v18, v19
        ].filter(v => v !== undefined)

        let count = Math.min(values.length, BIN_MAX)
        let len = 4 + count * 4
        let packet = pins.createBuffer(len)

        packet[0] = BIN_START
        packet[1] = binSeq
        packet[2] = count

        for (let i = 0; i < count; i++) {
            packet.setNumber(NumberFormat.Int32BE, 3 + i * 4, Math.round(values[i] * FACTOR))
        }

        packet[len - 1] = binChecksum(packet.slice(0, len - 1))
        serial.writeBuffer(packet)
        binSeq = (binSeq + 1) & 0xFF
    }

    /**
    * Send opptil 20 variabler som binærpakke via E32
    */
    //% block="E32 send binær %v0 | Til adresse %addr Kanal %channel"
    //% expandableArgumentMode="toggle"
    //% addr.defl=0 addr.min=0 addr.max=65535
    //% channel.defl=15 channel.min=0 channel.max=31
    //% group="Binær"
    //% weight=100
    export function e32SendBinaryNew(
        v0: number,
        addr: number,
        channel: number,
        v1?: number, v2?: number, v3?: number, v4?: number,
        v5?: number, v6?: number, v7?: number, v8?: number, v9?: number,
        v10?: number, v11?: number, v12?: number, v13?: number, v14?: number,
        v15?: number, v16?: number, v17?: number, v18?: number, v19?: number
    ) {
        if (e32Pins.config) return

        // Sjekk adresse og kanal
        if (addr < 0 || addr > 65535) return
        if (channel < 0 || channel > 31) return

        setNormalMode()

        // Lag adressestreng (2 byte)
        let addrStr: string
        if (addr <= 255) {
            addrStr = "00" + decToHexString(addr, 16)
        } else {
            let lo = addr & 0xff
            let hi = (addr >> 8) & 0xff
            addrStr = decToHexString(hi, 16) + decToHexString(lo, 16)
        }

        let byte3Str = decToHexString(channel & 0x1f, 16)

        // Samle variabler
        let values = [
            v0, v1, v2, v3, v4, v5, v6, v7, v8, v9,
            v10, v11, v12, v13, v14, v15, v16, v17, v18, v19
        ].filter(v => v !== undefined)

        let count = Math.min(values.length, BIN_MAX)
        let len = 4 + count * 4
        let packet = pins.createBuffer(len)

        // Startbyte, sekvensnummer, antall variabler
        packet[0] = BIN_START
        packet[1] = binSeq
        packet[2] = count

        // Legg inn int32 × faktor 1000
        for (let i = 0; i < count; i++) {
            packet.setNumber(NumberFormat.Int32BE, 3 + i * 4, Math.round(values[i] * FACTOR))
        }

        // Checksum
        packet[len - 1] = binChecksum(packet.slice(0, len - 1))

        // Send adresse/kanal først (som i e32SendStringFixed)
        serial.writeBuffer(Buffer.fromHex(addrStr + byte3Str))
        serial.writeBuffer(packet)

        // Øk sekvensnummer
        binSeq = (binSeq + 1) & 0xFF
    }

    // =====================================================================
    // MOTTAK
    // =====================================================================
    /**
     * Start mottak i bakgrunnen
     */
    //% block="E32 start binær mottak"
    //% group="Binær"
    //% weight=95
    export function e32StartBinaryReceiver() {
        control.inBackground(() => {
            while (true) {
                let b = serial.readBuffer(1)
                if (b.length == 0) continue

                binRxBuffer = binRxBuffer.concat(b)

                    while (binRxBuffer.length >= 4) {
                    if (binRxBuffer[0] != BIN_START) {
                        binRxBuffer = binRxBuffer.slice(1)
                        continue
                    }

                    let count = binRxBuffer[2]
                    if (count > BIN_MAX) {
                        binRxBuffer = binRxBuffer.slice(1)
                        continue
                    }

                    let len = 4 + count * 4
                    if (binRxBuffer.length < len) break

                    let pkt = binRxBuffer.slice(0, len)
                    binRxBuffer = binRxBuffer.slice(len)

                    if (binChecksum(pkt.slice(0, len - 1)) != pkt[len - 1]) continue
                    if (!binHandler) continue

                    let values: number[] = []
                    for (let i = 0; i < count; i++) {
                        values.push(pkt.getNumber(NumberFormat.Int32BE, 3 + i * 4) / FACTOR)
                    }

                    binHandler(values)
                }
            }
        })
    }

    /**
     * Kjør kode når pakke mottas
     */
    //% block="når E32 binær pakke mottatt"
    //% draggableParameters=reporter
    //% group="Binær"
    //% weight=90
    export function onE32BinaryReceived(cb: (values: number[]) => void) {
        binHandler = cb
    }

}

