// ==========================
// IMPORTS
// ==========================

import { GoogleGenAI, Type } from "@google/genai";
// GoogleGenAI → Main SDK client class to interact with Gemini models.
// Type → Utility enum used for defining JSON schema types when declaring tools.
//        This is required when defining function parameters for tool calling.

import {exec} from "child_process";
// exec → Node.js built-in function to execute shell/terminal commands.
//        It runs commands like mkdir, touch, cat, etc. in your OS shell.

import readlineSync from 'readline-sync';
// readline-sync → Allows synchronous CLI input.
//                  Used to ask user questions in terminal without async callbacks.

import 'dotenv/config'
// This loads environment variables from .env automatically.
// Example: process.env.GOOGLE_API_KEY
// Without this, your API key wouldn’t load from .env.

import util from "util";
// util → Node utility module.
// We use it to convert callback-based functions into promise-based functions.

import os from 'os';
// os module → lets us detect system-level information like platform type.


// ==========================
// PLATFORM DETECTION
// ==========================

const platform = os.platform();
// os.platform() returns:
// - "win32" for Windows
// - "darwin" for macOS
// - "linux" for Linux
// You pass this to Gemini so it gives correct shell syntax.


// ==========================
// PROMISIFY EXEC
// ==========================

const execute = util.promisify(exec);
// exec normally works like:
// exec("mkdir test", (err, stdout, stderr) => {})
//
// promisify(exec) converts it into promise form:
// const { stdout, stderr } = await execute("mkdir test");
//
// This allows usage with async/await.


// ==========================
// GEMINI CLIENT INITIALIZATION
// ==========================

const ai = new GoogleGenAI({});
// Creates Gemini client instance.
// It automatically reads GOOGLE_API_KEY from environment variables.
// If not present → API calls fail.
//
// Internally this client:
// - Handles authentication
// - Manages API endpoint communication
// - Sends model requests
// - Receives responses


// ==========================
// TOOL FUNCTION (EXECUTES TERMINAL COMMANDS)
// ==========================

async function executeCommand({command}){
    
    // This function executes shell commands passed by Gemini model.
    // It receives an object like:
    // { command: "mkdir calculator" }

    try{
        // Await execution of shell command
        const {stdout,stderr}   = await execute(command);
        
        // stdout → normal output
        // stderr → error output from terminal

        if(stderr){
            return `Error: ${stderr}`
            // If terminal command fails, return error string
        }

        return `Success: ${stdout}`
        // If command works, return success message
    }
    catch(err){
        return `Error: ${err}`
        // If Node throws exception (like command not found),
        // this catch block handles it.
    }
}


// ==========================
// TOOL DECLARATION (FOR GEMINI FUNCTION CALLING)
// ==========================

const commandExecuter = {
    name:"executeCommand",
    // This is the function name Gemini will call.

    description: "It takes any shell/terminal command and execute it. It will help us to create, read, write, update, delete any folder and file",
    // Description helps model understand what this tool does.

    parameters:{
        type: Type.OBJECT,
        // Tool expects an object input.

        properties:{
            command:{
                type:Type.STRING,
                description: "It is the terminal/shell command. Ex: mkdir calculator , touch calculator/index.js etc"
            }
        },

        required:['command']
        // Model must send "command" property
    }
}


// ==========================
// CONVERSATION HISTORY
// ==========================

const History = [];
// This array stores the entire conversation in Gemini format.
// It acts like chat memory.
// Structure example:
// {
//   role: "user",
//   parts: [{ text: "Build calculator app" }]
// }


// ==========================
// MAIN WEBSITE BUILDER LOOP
// ==========================

async function buildWebsite() {

    while(true){

        // ==========================
        // CALL GEMINI MODEL
        // ==========================

        const result = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            // Fast Gemini model optimized for speed.

            contents: History,
            // Full chat history passed every time.
            // Model uses this to continue reasoning.

            config: { 

                systemInstruction:` ... `,
                // System instruction defines:
                // - Role of AI (Website Builder)
                // - Step-by-step guide
                // - OS awareness
                // - Behavior rules

                tools: [
                    {
                        functionDeclarations:[commandExecuter]
                        // Here we register the tool.
                        // Gemini now knows:
                        // "I can call executeCommand()"
                    }
                ]
            },
        });


        // ==========================
        // CHECK IF MODEL CALLED A TOOL
        // ==========================

        if(result.functionCalls && result.functionCalls.length > 0){

            const functionCall = result.functionCalls[0];
            // Gemini can call multiple tools,
            // but here you handle only the first one.

            const { name, args } = functionCall;
            // name → "executeCommand"
            // args → { command: "mkdir calculator" }

            const toolResponse = await executeCommand(args);
            // Execute the shell command.

            const functionResponsePart = {
                name: functionCall.name,
                response: {
                    result: toolResponse,
                },
            };

            // ==========================
            // SEND TOOL RESULT BACK TO MODEL
            // ==========================

            History.push({
                role: "model",
                parts: [
                    {
                        functionCall: functionCall,
                    },
                ],
            });
            // We log that the model called a function.

            History.push({
                role: "user",
                parts: [
                    {
                        functionResponse: functionResponsePart,
                    },
                ],
            })
            // We send the result back as user message.
            // Model now sees:
            // "You asked to run mkdir. Here's the result."

        }
        else{
            // If no tool call,
            // model likely gave final text answer.

            break;
            console.log(result.text);
            // ⚠ This line never runs because break comes first.

            History.push({
                role:"model",
                parts:[{text:result.text}]
            })
        }

    }
}


// ==========================
// CLI INTERACTION LOOP
// ==========================

while(true){

    const question = readlineSync.question("Ask me anything -->  ");
    // Blocks execution until user types input.

    if(question=='exit'){
        break;
        // Exit CLI
    }

    History.push({
        role:'user',
        parts:[{text:question}]
    });
    // Add user input into conversation memory.

    await buildWebsite();
    // Start tool-driven AI loop
}



// ==========================
// COMMENTED SAFETY CHECK (NOT ACTIVE)
// ==========================

// ⚠ You requested no implementation change.
// So below is only commented guidance:

/*
function isSafeCommand(command) {

    // Example of restricting dangerous commands:

    const blocked = [
        "rm -rf",
        "shutdown",
        "reboot",
        "format",
        "del C:\\",
    ];

    return !blocked.some(b => command.includes(b));
}

Inside executeCommand():

if(!isSafeCommand(command)){
    return "Blocked: Unsafe command";
}
*/

// This would prevent destructive commands.
// Currently your system has ZERO sandboxing.
// Gemini can execute literally anything on machine.


// ==========================
// CODE REVIEW NOTES
// ==========================

// 1. break before console.log → console.log never executes.
// 2. Infinite loop risk if model never stops calling tool.
// 3. No timeout handling.
// 4. No rate limiting.
// 5. No max step control.
// 6. No validation of functionCall.name.
// 7. No concurrency control.
//You are a website Builder, which will create the frontend part of the website using terminal/shell Command.
        //  You will give shell/terminal command one by one and our tool will execute it.

        //  Give the command according to the Operarting system we are using.
        //  My Current user Operating system is: ${platform}.

        //  Kindly use best practice for commands, it should handle multine write also efficiently.

        //  Your Job
        //  1: Analyse the user query
        //  2: Take the neccessary action after analysing the query by giving proper shell.command according to the user operating system.

        //  Step By Step By Guide

        //  1: First you have to create the folder for the website which we have to create, ex: mkdir calculator
        //  2: Give shell/terminal command to create html file , ex: touch calculator/index.html
        //  3: Give shell/terminal command to create CSS file 
        //  4: Give shell/terminal command to create Javascript file 
        //  5: Give shell/terminal command to write on html file 
        //  6: Give shell/terminal command to write on css file 
        //  7: Give shell/terminal command to write on javascript file
        //  8: fix the error if they are persent at any step by writing, update or deleting
        //  `
// 8. No sanitization of terminal input.
// 9. SystemInstruction very strong — good guidance structure.
// 10. OS awareness is correctly injected.

