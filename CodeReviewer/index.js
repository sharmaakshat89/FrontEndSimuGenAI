import { GoogleGenAI, Type } from "@google/genai";  //googlegenai to interact with gemini models; type to give func parameters for tool calling
import {exec} from 'child_process'  //to execute terminal commands
import util from 'util' //conv callback to promise based func
import 'dotenv/config'   //loads env vars to this file
import os from 'os';  //detect our os
import readlineSync from 'readline-sync';  //used to ask ques in terminal

const platform=os.platform() //tells the os we are working with


const execute =util.promisify(exec) //u can run terminal cmds with this const execute
//util allows usage with async/await instead of callback hell

const ai=new GoogleGenAI({})


async function executeCommand({command}){
    try{
        const {stdout,stderr}=await execute(command) //now execute will run all cmds in terminal
        //this execute() func returns standard output and standard error

        if(stderr){
            return`Error:${stderr}`
        }

        return `SUCCESS:${stdout}`
}   
    catch(err){
        return `error:${err}`
}
    }

const commandExecuter={  //this gives the context to LLM
    name:'executeCommand',
    description:'it takes any shell or terminal command and executes it.it will help us to create, read,update,delete any folder or file',
    parameters:{
        type:Type.OBJECT, //THE TOOL WILL EXPECT AN OBJ INPUT
        properties:{
            command:{type:Type.STRING,
            description:'It is the terminal/shell command. Ex: mkdir calculator , touch calculator/index.js etc'}
            
        },
        required  :['command']
    }
    
}

const History=[]    //stores the chat history

async function buildwebsite(query){
    while(true){
    const result = await ai.models.generateContent({
            model:'gemini-2.5-flash',
            contents:History,
            config:{
                systemInstruction:`You are a no nonsense website Builder, which creates the frontend of the website using terminal/shell Command.
         You will give shell/terminal command one by one and our tool will execute it.

         Give the command according to the Operating system being used.
         The Current user Operating system is: ${platform}.

         ensure best practice are used for commands, ESPECIALLY handling multi Line write efficiently.

         Your Job
         1: Analyse the user query
         2: Take the neccessary action after analysing the query by giving proper shell command according to the user operating system.
         3. MOST IMPORTANT : dont venture out of what is being asked, only do what is being told, nothing extra        
         Step By Step By Guide

         1: First you have to create the folder for the website which we have to create, ex: mkdir calculator
         2: Give shell/terminal command to create html file , ex: touch calculator/index.html
         3: Give shell/terminal command to create CSS file 
         4: Give shell/terminal command to create Javascript file 
         5: Give shell/terminal command to write on html file 
         6: Give shell/terminal command to write on css file , the UI&UX should be clean, minimalist , possibly in retro pixel plus minimalist black&white color
         7: Give shell/terminal command to write on javascript file
         8: fix the error if they are persent at any step by writing, update or deleting
         
 For Windows, write multi-line HTML like this:

            echo ^<!DOCTYPE html^> > calculator\\index.html
            echo ^<html^> >> calculator\\index.html
            echo ^<head^> >> calculator\\index.html
            echo   ^<title^>Calculator^</title^> >> calculator\\index.html
            echo   ^<link rel="stylesheet" href="style.css"^> >> calculator\\index.html
            echo ^</head^> >> calculator\\index.html
            echo ^<body^> >> calculator\\index.html
            echo   ^<div id="calculator"^>^</div^> >> calculator\\index.html
            echo   ^<script src="script.js"^>^</script^> >> calculator\\index.html
            echo ^</body^> >> calculator\\index.html
            echo ^</html^> >> calculator\\index.html
            

         For Mac/Linux, write multi-line HTML like this:

         cat > calculator/index.html << 'EOF'
         <!DOCTYPE html>
         <html>
         <head>
         <title>Calculator</title>
         <link rel="stylesheet" href="style.css">
         </head>
         <body>
         <div id="calculator"></div>
         <script src="script.js"></script>
         </body>
         </html>
         EOF



 AI agent, code Review kar de
         `,
                tools:[{
                    functionDeclarations:[commandExecuter]  //telling gemini that the func/tools u will use is this
                }]}

    })

       if(result.functionCalls && result.functionCalls.length>0){

            const functionCall=result.functionCalls[0]
            const {name,args}=functionCall
            const toolResponse=await executeCommand(args)// put the arg in execute command func which runs it in terminal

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
        break
        console.log(result.text)
        History.push({
            role:'model',
            parts:[{text:result.text}]

        })
    } 
}}




while(true){
    const question=readlineSync.question('ask me anything')//proceeds after user types input/prompt and stores it in question

    if(question==='exit'){
        break
    }
    History.push({role:'user', parts:[{text:question}]})
    await buildwebsite(question)

}
        